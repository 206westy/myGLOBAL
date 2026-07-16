export type TcodeKey =
  | "ZCSR0010"
  | "ZCSR0070D_INSTALL"
  | "ZCSR0070D"
  | "ZCSR0140D"
  | "ZCSR0100"
  | "ZCSR0150"
  | "ZSDR0040D"

export type ImportPhase =
  | "parsing"
  | "lookup_extraction"
  | "importing"
  | "refreshing_views"
  | "complete"
  | "error"

export type ImportEvent =
  | { type: "phase"; phase: ImportPhase }
  | {
      type: "progress"
      current: number
      total: number
      successCount: number
      errorCount: number
    }
  | {
      type: "chunk_done"
      chunkIndex: number
      totalChunks: number
      rowsInChunk: number
      errors: ImportError[]
    }
  | { type: "error"; message: string; row?: number; column?: string }
  | { type: "complete"; summary: ImportSummary }

export interface ImportError {
  row: number
  column?: string
  message: string
  data?: Record<string, string>
}

export interface ImportSummary {
  tcode: TcodeKey
  fileName: string
  totalRows: number
  /** RPC 가 처리한 행 수(= inserted + updated + skipped). "실제 반영"이 아니다. */
  successCount: number
  errorCount: number
  durationMs: number
  errors: ImportError[]
  /**
   * DB 실제 반영 내역. upsert RPC 가 inserted/updated/skipped 를 돌려주는
   * T-code 에서만 채워진다(미지원 RPC 는 undefined → UI 는 successCount 만 표시).
   * skipped = no-op guard 가 "값이 이미 같다"고 판단해 UPDATE 를 건너뛴 행.
   */
  breakdown?: ImportBreakdown
}

export interface ImportBreakdown {
  inserted: number
  updated: number
  skipped: number
  /**
   * 전체 스냅샷 동기화로 삭제된 행 수. fullSnapshotSync T-code 에서만 채워진다.
   * CSV 에 없어서 지워진 = SAP 에서 사라진 엔티티의 잔재.
   */
  deleted?: number
  /** 삭제된 엔티티 키 목록(감사용). 많으면 앞부분만. */
  deletedEntities?: string[]
}

export type TransformType =
  | "koreanTime"
  | "commaNumber"
  | "booleanYN"
  | "booleanTF"
  | "integer"
  | "numeric"
  | "date"

export interface LookupExtraction {
  table: string
  rpcFunction: string
  codeColumn: string
  nameColumn: string
  extraColumns?: Record<string, string>
}

// 복합 키(code/name 없음) 조합 lookup 추출 (예: lu_voc_cascade)
export interface CascadeExtraction {
  table: string
  rpcFunction: string
  columns: Record<string, string>  // { db컬럼: CSV헤더 }
  keyColumns: string[]             // 중복 제거용 복합 키
}

export interface TcodeConfig {
  tcode: TcodeKey
  label: string
  description: string
  targetTable: string
  rpcFunction: string
  csvHeaderMap: Record<string, string>
  transformations: Record<string, TransformType>
  lookupExtractions: LookupExtraction[]
  cascadeExtractions?: CascadeExtraction[]
  isUnpivot?: boolean
  unpivotConfig?: {
    fixedColumns: string[]
    divisionColumn: string
    monthColumnPattern: RegExp
  }
  /**
   * 전체 스냅샷 T-code. CSV 가 "그 시점의 전부"라서, 업서트 후 CSV 에 없는
   * 행을 지워야 DB 가 CSV 와 일치한다(업서트만으로는 유령 행이 쌓인다).
   * 설정되면 임포트 마지막에 syncRpc 를 호출하고, 화면에 교체 안내를 띄운다.
   */
  fullSnapshotSync?: {
    /** 업서트 후 호출할 삭제 동기화 RPC */
    syncRpc: string
    /** 동기화 대상 엔티티 키가 담긴 DB 컬럼 (예: sap_equip_no) */
    entityColumn: string
    /** 삭제 범위를 한정할 기간 키가 담긴 DB 컬럼 (예: year_month) */
    scopeColumn: string
  }
}

export interface ImportState {
  selectedTcode: TcodeKey | null
  file: File | null
  csvRowCount: number
  csvColumns: string[]
  phase: ImportPhase | null
  progress: {
    current: number
    total: number
    successCount: number
    errorCount: number
  }
  errors: ImportError[]
  isImporting: boolean
  importHistory: ImportLogEntry[]
}

// reset_import_data() RPC 결과: 비우기 전 각 테이블의 행 수.
export interface ImportResetResult {
  cleared: {
    equipment: number
    service_orders: number
    service_tasks: number
    part_usage: number
    equipment_monthly_metrics: number
    sales_forecast_domestic: number
    import_logs: number
  }
}

export interface ImportLogEntry {
  id: string
  tcode: string
  file_name: string
  row_count: number
  success_count: number
  error_count: number
  status: string
  started_at: string
  completed_at: string | null
}
