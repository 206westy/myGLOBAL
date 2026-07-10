// Maint Quality (maint rework 분석) 공유 타입 — FE/서버 공용 DTO.
// 리워크 정의: priority_code '6'/'7'/'8' = 1st/2nd/3rd Rework (DB maint_is_rework 와 동일)

export type MetricKey =
  | 'rework_rate'
  | 'rework_cnt'
  | 'order_cnt'
  | 'rework_hours'
  | 'escalation_rate';

export type DimensionKey =
  | 'country_code'
  | 'customer_code'
  | 'customer_line_code'
  | 'branch'
  | 'model_code'
  | 'business_type_code'
  | 'act_type_code'
  | 'warranty_code'
  | 'cost_type_code'
  | 'defect_code'
  | 'cause_code'
  | 'module'
  | 'chamber'
  | 'part_group_code';

// 공용 chart-kit 제네릭을 이 feature 의 메트릭/디멘전 키로 좁혀서 재수출한다.
import type {
  ChartCardConfig as KitChartCardConfig,
  ChartCardLayout,
  FilterValue as KitFilterValue,
  IndexDef as KitIndexDef,
  IndexKind,
} from '@/components/chart-kit/types';

export type { ChartCardLayout, IndexKind };
export type IndexDef = KitIndexDef<MetricKey | DimensionKey>;
export type FilterValue = KitFilterValue<DimensionKey>;
export type ChartCardConfig = KitChartCardConfig<MetricKey, DimensionKey>;

export type Granularity = 'year' | 'quarter' | 'month';

// ---------- 서버 DTO ----------

// get_maint_rework_agg 1행. rate 류는 합산 불가라 클라이언트가 롤업 후 계산한다.
export interface AggPoint {
  period: string | null;    // 'YYYY-MM-01' (bucket=total 이면 null)
  groupKey: string | null;
  orderCnt: number;
  reworkCnt: number;
  rework1stCnt: number;
  rework2ndCnt: number;
  rework3rdCnt: number;
  workMinSum: number;
  reworkWorkMinSum: number;
}

export interface AggRequest {
  bucket?: 'month' | 'total';
  groupBy?: DimensionKey | null;
  filters?: Partial<Record<DimensionKey, string[]>>;
  dateFrom?: string | null;
  dateTo?: string | null;
}

export interface ChronicEquip {
  equipNo: string;
  modelCode: string | null;
  countryCode: string | null;
  customerLineCode: string | null;
  orderCnt: number;
  reworkCnt: number;
  rework1stCnt: number;
  rework2ndCnt: number;
  rework3rdCnt: number;
  workMinSum: number;
  reworkWorkMinSum: number;
  lastReworkDate: string | null;
}

export interface FilterOption {
  code: string;
  name: string | null;      // 룩업 명칭 (module/chamber 는 자유값이라 null)
  orderCnt: number;         // 해당 값의 maint order 수 (드롭다운 정렬용)
}

export type FilterOptions = Record<DimensionKey, FilterOption[]>;

export interface OrderRow {
  orderNo: string;
  workStartDate: string | null;
  countryCode: string | null;
  customerCode: string | null;
  customerLineCode: string | null;
  modelCode: string | null;
  equipNo: string | null;
  priorityCode: string | null;
  defectCode: string | null;
  defectText: string | null;
  causeCode: string | null;
  causeText: string | null;
  module: string | null;
  chamber: string | null;
  partGroupCode: string | null;
  totalWorkingTimeMin: number | null;
}

export interface OrdersRequest {
  filters?: Partial<Record<DimensionKey, string[]>>;
  dateFrom?: string | null;
  dateTo?: string | null;
  reworkOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export interface OrdersResponse {
  rows: OrderRow[];
  total: number;
}

// ---------- 기여도 분해 (Detail 탭) ----------

// 계층: L1 country → L2 branch → L3 model → L4 defect(리프).
// path 길이 = 현재 드릴 깊이 → 다음 인덱스 디멘전이 자식 레벨이 된다.
export const CONTRIBUTION_LEVELS: {
  dim: DimensionKey;
  label: string;
}[] = [
  { dim: 'country_code', label: 'Country' },
  { dim: 'branch',       label: 'Branch'  },
  { dim: 'model_code',   label: 'Model'   },
  { dim: 'defect_code',  label: 'Defect'  },
];

// get_maint_rework_contribution 1행 — 요청 path 의 직계 자식 기여.
export interface ContributionNode {
  groupKey: string;         // 자식 코드
  level: number;            // 1(country) ~ 4(defect)
  delta: number;            // 기여도 %p (전역 Δ 기준)
  rateP0: number;           // 노드 리워크율 % (P0)
  rateP1: number;
  weightP0: number;         // 전역 order 비중 (P0)
  weightP1: number;
  hasChildren: boolean;     // 리프(defect)면 false
  orderCntP0: number;
  orderCntP1: number;
  reworkCntP0: number;
  reworkCntP1: number;
}

export interface ContributionRequest {
  path?: string[];                                  // 드릴 경로 코드
  filters?: Partial<Record<DimensionKey, string[]>>;
  p0From?: string | null;                           // 'YYYY-MM' (P0 시작월)
  p0To?: string | null;
  p1From?: string | null;
  p1To?: string | null;
}
