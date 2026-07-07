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
