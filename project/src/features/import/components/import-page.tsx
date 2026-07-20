"use client"

import { useCallback, useRef, useState } from "react"
import { Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { useToast } from "@/hooks/use-toast"
import { useImportStore } from "../hooks/use-import-store"
import { getTcodeConfig, TCODE_IMPORT_ORDER } from "../lib/tcode-config"
import { startImport } from "../lib/import-client"
import { resetImportData } from "../api"
import { ImportProgressPanel } from "./import-progress-panel"
import { ErrorLogPanel } from "./error-log-panel"
import { ImportHistoryTable } from "./import-history-table"
import type { TcodeKey, ImportEvent } from "../lib/types"

const TCODE_CSV_MAP: Record<TcodeKey, { file: string; label: string }> = {
  ZCSR0010: { file: "Database/SAP/ZCSR0010.csv", label: "장비마스터" },
  ZCSR0070D_INSTALL: { file: "Database/SAP/ZCSR0070D_INSTALL.csv", label: "셋업오더" },
  ZCSR0070D: { file: "Database/SAP/ZCSR0070D_MAINT.csv", label: "서비스오더" },
  ZCSR0140D: { file: "Database/SAP/ZCSR0140D.csv", label: "태스크상세" },
  ZCSR0100: { file: "Database/SAP/ZCSR0100.csv", label: "파트사용이력" },
  ZCSR0150: { file: "Database/SAP/ZCSR0150.csv", label: "월별가동이력" },
  ZSDR0040D: { file: "Database/SAP/ZSDR0040D.csv", label: "국내FCST" },
}

export function ImportPage() {
  const selectedTcode = useImportStore((s) => s.selectedTcode)
  const phase = useImportStore((s) => s.phase)
  const progress = useImportStore((s) => s.progress)
  const breakdown = useImportStore((s) => s.breakdown)
  const errors = useImportStore((s) => s.errors)
  const isImporting = useImportStore((s) => s.isImporting)

  const { toast } = useToast()
  const [resetOpen, setResetOpen] = useState(false)
  const [isResetting, setIsResetting] = useState(false)

  const startTimeRef = useRef<number | null>(null)

  const handleReset = useCallback(async () => {
    setIsResetting(true)
    try {
      const result = await resetImportData()
      const total = Object.values(result.cleared).reduce((a, b) => a + b, 0)
      useImportStore.getState().reset()
      setResetOpen(false)
      toast({
        title: "데이터 초기화 완료",
        description: `${total.toLocaleString()}개 행 삭제 (D0 팩트 + 로그). 룩업(lu_*)·커스텀 데이터는 보존됨.`,
      })
    } catch (e) {
      toast({
        title: "초기화 실패",
        description: e instanceof Error ? e.message : "데이터 초기화 실패",
        variant: "destructive",
      })
    } finally {
      setIsResetting(false)
    }
  }, [toast])

  const handleImport = useCallback(async (tcode: TcodeKey) => {
    const s = useImportStore.getState()
    const csv = TCODE_CSV_MAP[tcode]

    s.reset()
    s.setTcode(tcode)
    s.setIsImporting(true)
    s.setPhase("parsing")
    startTimeRef.current = Date.now()

    await startImport(tcode, csv.file, (event: ImportEvent) => {
      const st = useImportStore.getState()
      switch (event.type) {
        case "phase":
          st.setPhase(event.phase)
          break
        case "progress":
          st.setProgress({
            current: event.current,
            total: event.total,
            successCount: event.successCount,
            errorCount: event.errorCount,
          })
          break
        case "chunk_done":
          if (event.errors.length > 0) st.addErrors(event.errors)
          break
        case "error":
          st.setPhase("error")
          st.addErrors([{ row: event.row ?? 0, message: event.message }])
          break
        case "complete":
          st.setPhase("complete")
          st.setProgress({
            current: event.summary.totalRows,
            total: event.summary.totalRows,
            successCount: event.summary.successCount,
            errorCount: event.summary.errorCount,
          })
          st.setBreakdown(event.summary.breakdown ?? null)
          break
      }
    })

    useImportStore.getState().setIsImporting(false)
  }, [])

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Data Import</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            SAP mySERVICE CSV 데이터를 PostgreSQL에 임포트합니다. 순서대로 실행하세요.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 text-destructive hover:bg-destructive/5 hover:text-destructive"
          onClick={() => setResetOpen(true)}
          disabled={isImporting || isResetting}
        >
          <Trash2 className="mr-1.5 h-4 w-4" />
          데이터 초기화
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {TCODE_IMPORT_ORDER.map((tcode, idx) => {
          const config = getTcodeConfig(tcode)
          const csv = TCODE_CSV_MAP[tcode]
          const isRunning = isImporting && selectedTcode === tcode
          const isDone = selectedTcode === tcode && phase === "complete"
          const isError = selectedTcode === tcode && phase === "error"
          const lookupCount = config.lookupExtractions.length
          const fillsPersonnel = tcode === "ZCSR0140D"

          return (
            <button
              key={tcode}
              onClick={() => handleImport(tcode)}
              disabled={isImporting}
              className={cn(
                "flex items-start gap-3 rounded-lg border-2 p-4 text-left transition-all",
                "hover:border-primary/50 hover:bg-accent/50",
                "disabled:opacity-50 disabled:cursor-not-allowed",
                isRunning && "border-yellow-500 bg-yellow-500/5 animate-pulse",
                isDone && "border-green-500 bg-green-500/5",
                isError && "border-red-500 bg-red-500/5",
                !isRunning && !isDone && !isError && "border-border bg-card",
              )}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-sm font-semibold">
                  {config.tcode}
                  <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">
                    {csv.label}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-xs text-muted-foreground font-mono">
                  {csv.file}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                    {config.targetTable}
                  </span>
                  {config.fullSnapshotSync && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
                      전체 교체
                    </span>
                  )}
                  {(lookupCount > 0 || fillsPersonnel) && (
                    <span className="text-[11px] text-muted-foreground">
                      + 룩업
                      {lookupCount > 0 && ` ${lookupCount}개`}
                      {fillsPersonnel && (lookupCount > 0 ? " · lu_personnel" : " lu_personnel")}
                    </span>
                  )}
                </div>
                {config.fullSnapshotSync && (
                  <div className="mt-1.5 rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] leading-relaxed text-amber-800">
                    <b>항상 최신 &ldquo;전체&rdquo; 추출로 교체하세요.</b> 이 CSV 가 곧 정답으로
                    취급되어, <b>CSV 에 없는 설비의 데이터는 삭제</b>됩니다. 일부만 추출한 파일을
                    올리면 나머지 설비가 지워집니다. (삭제 범위는 CSV 에 포함된 월로 한정)
                  </div>
                )}
                {isRunning && phase && (
                  <div className="mt-1 text-xs font-medium text-yellow-600">
                    {phase}...
                  </div>
                )}
                {isDone && (
                  <div className="mt-1 text-xs font-medium text-green-600">
                    {breakdown
                      ? `신규 ${breakdown.inserted.toLocaleString()} · 변경 ${breakdown.updated.toLocaleString()} · 동일 ${breakdown.skipped.toLocaleString()}`
                      : `${progress.successCount.toLocaleString()} rows OK`}
                    {progress.errorCount > 0 && `, ${progress.errorCount} errors`}
                  </div>
                )}
              </div>
            </button>
          )
        })}
      </div>

      <ImportProgressPanel
        phase={phase}
        progress={progress}
        breakdown={breakdown}
        startTime={startTimeRef.current}
      />

      <ErrorLogPanel errors={errors} />

      <ImportHistoryTable />

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={(o) => {
          if (!isResetting) setResetOpen(o)
        }}
        title="임포트 데이터 초기화?"
        description={
          "D0 팩트 6개 테이블 + 임포트 로그를 전부 삭제합니다.\n룩업(lu_*)과 커스텀 데이터(인력·브랜치·VOC 등)는 보존됩니다.\n\n되돌릴 수 없습니다. 계속할까요?"
        }
        confirmLabel="초기화"
        variant="destructive"
        pending={isResetting}
        onConfirm={handleReset}
      />
    </div>
  )
}
