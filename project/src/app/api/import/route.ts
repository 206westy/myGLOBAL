import { createServiceClient } from "@/lib/supabase/server"
import { getTcodeConfig } from "@/features/import/lib/tcode-config"
import { transformRow, unpivotMetricsRow, stripLeadingZeros } from "@/features/import/lib/csv-transforms"
import { extractLookups } from "@/features/import/lib/lookup-extractor"
import type { ImportEvent, ImportError, TcodeKey } from "@/features/import/lib/types"
import Papa from "papaparse"
import { readFileSync } from "fs"
import { resolve } from "path"

const CHUNK_SIZE = 2000

// Supabase 의 PostgrestError 는 Error 인스턴스가 아닌 평범한 객체다.
// String(err) 하면 "[object Object]" 가 되어 진짜 원인이 통째로 사라지므로
// code/details/hint 까지 살려서 문자열로 만든다.
function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === "string") return err
  if (err && typeof err === "object") {
    const e = err as { message?: string; code?: string; details?: string; hint?: string }
    if (e.message) {
      const extra = [e.code && `code=${e.code}`, e.details, e.hint].filter(Boolean).join(" | ")
      return extra ? `${e.message} (${extra})` : e.message
    }
    try {
      return JSON.stringify(err)
    } catch {
      return String(err)
    }
  }
  return String(err)
}

// 프로젝트 루트에서 상대 경로로 파일을 찾기 위한 베이스
const PROJECT_ROOT = resolve(process.cwd(), "..")

export async function POST(request: Request) {
  const body = await request.json()
  const { tcode, filePath } = body as { tcode: TcodeKey; filePath: string }

  if (!tcode || !filePath) {
    return new Response("Missing tcode or filePath", { status: 400 })
  }

  const config = getTcodeConfig(tcode)
  if (!config) {
    return new Response(`Unknown tcode: ${tcode}`, { status: 400 })
  }

  // 파일 읽기 (프로젝트 루트 기준 상대 경로)
  let csvText: string
  const fullPath = resolve(PROJECT_ROOT, filePath)
  try {
    csvText = readFileSync(fullPath, "utf-8").replace(/^\uFEFF/, "")
  } catch (err) {
    return new Response(`파일을 찾을 수 없습니다: ${fullPath}`, { status: 404 })
  }

  const fileName = filePath.split("/").pop() ?? filePath
  const supabase = createServiceClient()
  const startTime = Date.now()

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      const send = (event: ImportEvent) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
      }

      try {
        // Phase 1: Parse CSV
        send({ type: "phase", phase: "parsing" })
        const parsed = Papa.parse<Record<string, string>>(csvText, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.replace(/\u00A0/g, " ").trim(),
        })
        const csvData = parsed.data

        // Normalize model codes before any extraction/upsert. SAP exports the
        // same model with inconsistent zero-padding ("033" vs "33"), which
        // created duplicate lu_models rows and split fact-table references.
        // Detect every CSV column that feeds model_code (fact rows + lu_models
        // lookup) and strip leading zeros so all variants converge.
        const modelCodeHeaders = new Set<string>()
        for (const [csvHeader, dbColumn] of Object.entries(config.csvHeaderMap)) {
          if (dbColumn === "model_code") modelCodeHeaders.add(csvHeader)
        }
        for (const extraction of config.lookupExtractions) {
          if (extraction.table === "lu_models") modelCodeHeaders.add(extraction.codeColumn)
        }
        if (modelCodeHeaders.size > 0) {
          for (const csvRow of csvData) {
            for (const header of modelCodeHeaders) {
              if (csvRow[header] != null) csvRow[header] = stripLeadingZeros(csvRow[header])
            }
          }
        }

        // Phase 2: Extract & upsert lookup tables
        send({ type: "phase", phase: "lookup_extraction" })
        const lookups = extractLookups(csvData, config.lookupExtractions)
        for (const lookup of lookups) {
          // upsert_lookup_batch와 upsert_lookup_with_group_batch만 p_table 필요
          const needsTable = lookup.rpcFunction === "upsert_lookup_batch" || lookup.rpcFunction === "upsert_lookup_with_group_batch"
          const params = needsTable
            ? { p_table: lookup.table, p_rows: lookup.rows }
            : { p_rows: lookup.rows }
          const { error: lookupErr } = await supabase.rpc(lookup.rpcFunction, params as Record<string, unknown>)
          if (lookupErr) {
            console.error(`Lookup ${lookup.table} error:`, lookupErr.message)
          }
        }

        // cascade 추출: 복합 키 조합 lookup (예: lu_voc_cascade)
        if (config.cascadeExtractions) {
          for (const cascade of config.cascadeExtractions) {
            const seen = new Set<string>()
            const rows: Record<string, string>[] = []
            for (const csvRow of csvData) {
              const row: Record<string, string> = {}
              let hasAll = true
              for (const [dbCol, csvCol] of Object.entries(cascade.columns)) {
                const val = (csvRow[csvCol] ?? "").trim()
                if (!val) { hasAll = false; break }
                row[dbCol] = val
              }
              if (!hasAll) continue
              const key = cascade.keyColumns.map((k) => row[k]).join("|")
              if (seen.has(key)) continue
              seen.add(key)
              rows.push(row)
            }
            if (rows.length > 0) {
              const { error: cascadeErr } = await supabase.rpc(cascade.rpcFunction, { p_rows: rows })
              if (cascadeErr) {
                console.error(`Cascade ${cascade.table} error:`, cascadeErr.message)
              }
            }
          }
        }

        // Phase 3: Transform rows
        send({ type: "phase", phase: "importing" })

        let transformedRows: Record<string, unknown>[]

        if (config.isUnpivot && config.unpivotConfig) {
          const fixedMap: Record<string, string> = {}
          for (const [csvH, dbC] of Object.entries(config.csvHeaderMap)) {
            fixedMap[csvH] = dbC
          }

          transformedRows = []
          for (const csvRow of csvData) {
            const unpivoted = unpivotMetricsRow(
              csvRow,
              fixedMap,
              config.unpivotConfig.divisionColumn,
              config.unpivotConfig.monthColumnPattern
            )
            for (const u of unpivoted) {
              transformedRows.push({
                ...u.fixedData,
                year_month: u.year_month,
                division: u.division,
                value: u.value,
              })
            }
          }
        } else {
          transformedRows = csvData.map((row) => {
            const mapped = transformRow(row, config.csvHeaderMap, config.transformations)
            const filtered: Record<string, unknown> = {}
            for (const [key, val] of Object.entries(mapped)) {
              if (!key.startsWith("_")) {
                filtered[key] = val
              }
            }
            return filtered
          })
        }

        // Phase 4: Chunk and upsert
        const totalRows = transformedRows.length
        const totalChunks = Math.ceil(totalRows / CHUNK_SIZE)
        let successCount = 0
        let errorCount = 0
        const allErrors: ImportError[] = []
        // RPC 가 돌려주면 누적. 하나도 안 돌려주면 null 로 남겨 UI 가 표시를 생략한다.
        let insertedCount: number | null = null
        let updatedCount = 0
        let skippedCount = 0

        for (let i = 0; i < totalChunks; i++) {
          const chunk = transformedRows.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
          const chunkErrors: ImportError[] = []

          try {
            const { data, error } = await supabase.rpc(config.rpcFunction, {
              p_rows: chunk,
            })

            if (error) throw new Error(toErrorMessage(error))

            const result = data as {
              success_count: number
              error_count: number
              errors: Array<{ row?: number; error: string }>
              inserted_count?: number
              updated_count?: number
              skipped_count?: number
            }
            successCount += result.success_count
            errorCount += result.error_count

            if (typeof result.inserted_count === "number") {
              insertedCount = (insertedCount ?? 0) + result.inserted_count
              updatedCount += result.updated_count ?? 0
              skippedCount += result.skipped_count ?? 0
            }

            for (const e of result.errors ?? []) {
              const importError: ImportError = {
                row: (i * CHUNK_SIZE) + (e.row ?? 0),
                message: e.error,
              }
              chunkErrors.push(importError)
              allErrors.push(importError)
            }
          } catch (chunkErr) {
            // Chunk-level failure: row-by-row retry
            for (let j = 0; j < chunk.length; j++) {
              try {
                const { data, error } = await supabase.rpc(config.rpcFunction, {
                  p_rows: [chunk[j]],
                })

                if (error) throw new Error(toErrorMessage(error))

                const result = data as { success_count: number; error_count: number; errors: Array<{ error: string }> }
                if (result.error_count > 0) {
                  const importError: ImportError = {
                    row: i * CHUNK_SIZE + j + 1,
                    message: result.errors?.[0]?.error ?? "Unknown error",
                  }
                  chunkErrors.push(importError)
                  allErrors.push(importError)
                  errorCount++
                } else {
                  successCount++
                }
              } catch (rowErr) {
                const importError: ImportError = {
                  row: i * CHUNK_SIZE + j + 1,
                  message: toErrorMessage(rowErr),
                }
                chunkErrors.push(importError)
                allErrors.push(importError)
                errorCount++
              }
            }
          }

          send({
            type: "chunk_done",
            chunkIndex: i,
            totalChunks,
            rowsInChunk: chunk.length,
            errors: chunkErrors,
          })

          send({
            type: "progress",
            current: Math.min((i + 1) * CHUNK_SIZE, totalRows),
            total: totalRows,
            successCount,
            errorCount,
          })
        }

        // Phase 4.5: 전체 스냅샷 동기화 — CSV 에 없는 엔티티 제거
        // 업서트는 INSERT/UPDATE 만 하므로, SAP 추출에서 빠진 설비의 행이
        // 그대로 남는다. 스냅샷 T-code 는 CSV 가 곧 정답이므로 여기서 지운다.
        // 삭제 범위는 CSV 가 다루는 기간(scopeColumn) 안으로만 한정한다 —
        // 추출이 롤링 윈도우로 바뀌어도 과거 이력이 날아가지 않도록.
        let deletedCount: number | undefined
        let deletedEntities: string[] | undefined
        if (config.fullSnapshotSync && errorCount === 0) {
          const { syncRpc, entityColumn, scopeColumn } = config.fullSnapshotSync
          const entities = [...new Set(transformedRows.map((r) => r[entityColumn]).filter(Boolean))]
          const scopes = [...new Set(transformedRows.map((r) => r[scopeColumn]).filter(Boolean))]

          const { data: syncData, error: syncError } = await supabase.rpc(syncRpc, {
            p_sap_equip_nos: entities,
            p_year_months: scopes,
          })

          if (syncError) {
            // 적재는 성공했으므로 임포트를 실패시키진 않되, 유령 행이 남았다는
            // 사실은 반드시 알린다.
            const msg = toErrorMessage(syncError)
            console.error(`[import] ${syncRpc} failed:`, msg)
            allErrors.push({
              row: 0,
              message: `적재는 완료됐으나 스냅샷 동기화 실패 — CSV 에 없는 옛 데이터가 남아 있을 수 있습니다: ${msg}`,
            })
          } else {
            const r = syncData as { deleted_count?: number; deleted_equips?: string[] }
            deletedCount = r?.deleted_count ?? 0
            deletedEntities = (r?.deleted_equips ?? []).slice(0, 50)
          }
        }

        // Phase 5: Refresh MVs
        send({ type: "phase", phase: "refreshing_views" })
        const { error: refreshError } = await supabase.rpc("refresh_all_materialized_views")
        if (refreshError) {
          // 적재는 이미 끝났으므로 임포트를 실패로 만들지는 않는다. 다만 조용히
          // 넘기면 대시보드가 옛 수치를 보여주므로 화면에도 알린다.
          const msg = toErrorMessage(refreshError)
          console.error("[import] refresh_all_materialized_views failed:", msg)
          allErrors.push({
            row: 0,
            message: `적재는 완료됐으나 MV refresh 실패 — 대시보드 수치가 갱신되지 않았습니다: ${msg}`,
          })
        }

        // Phase 6: Log import
        const durationMs = Date.now() - startTime
        await supabase.from("import_logs").insert({
          tcode: config.tcode,
          file_name: fileName,
          row_count: totalRows,
          success_count: successCount,
          error_count: errorCount,
          errors: allErrors.length > 0 ? allErrors.slice(0, 100) : null,
          status: errorCount === totalRows ? "failed" : "completed",
          completed_at: new Date().toISOString(),
        })

        send({
          type: "complete",
          summary: {
            tcode: config.tcode,
            fileName,
            totalRows,
            successCount,
            errorCount,
            durationMs,
            breakdown:
              insertedCount === null && deletedCount === undefined
                ? undefined
                : {
                    inserted: insertedCount ?? 0,
                    updated: updatedCount,
                    skipped: skippedCount,
                    deleted: deletedCount,
                    deletedEntities,
                  },
            errors: allErrors.slice(0, 100),
          },
        })
      } catch (err) {
        send({
          type: "error",
          message: toErrorMessage(err),
        })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}
