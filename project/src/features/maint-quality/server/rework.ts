import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  AggPoint,
  AggRequest,
  ChronicEquip,
  ContributionNode,
  ContributionRequest,
  DimensionKey,
  FilterOption,
  FilterOptions,
  OrderRow,
  OrdersRequest,
  OrdersResponse,
} from '../lib/types';
import { monthToDateFrom, monthToDateTo } from '../lib/date';

// BE 계층: maint rework MV/RPC 접근을 여기서만 소유한다. (route handler 만 호출)
// 집계는 전부 DB RPC(get_maint_rework_agg / get_maint_rework_equipment)가 수행 —
// 응답은 그룹 수만큼(수십 행)이라 PostgREST max-rows 제한·대량 전송 병목이 없다.

const DIMENSIONS: DimensionKey[] = [
  'country_code', 'customer_code', 'customer_line_code', 'branch', 'model_code',
  'business_type_code', 'act_type_code', 'warranty_code', 'cost_type_code',
  'defect_code', 'cause_code', 'module', 'chamber', 'part_group_code',
];

// 디멘전 → 룩업 테이블 (module/chamber 는 자유값이라 룩업 없음)
const DIM_LOOKUP: Partial<Record<DimensionKey, { table: string; nameCol: string }>> = {
  country_code:       { table: 'lu_countries',      nameCol: 'name_en' },
  customer_code:      { table: 'lu_customers',      nameCol: 'name' },
  customer_line_code: { table: 'lu_customer_lines', nameCol: 'name' },
  model_code:         { table: 'lu_models',         nameCol: 'name' },
  business_type_code: { table: 'lu_business_types', nameCol: 'name' },
  act_type_code:      { table: 'lu_act_types',      nameCol: 'name' },
  warranty_code:      { table: 'lu_warranty_codes', nameCol: 'name' },
  cost_type_code:     { table: 'lu_cost_types',     nameCol: 'name' },
  defect_code:        { table: 'lu_defect_codes',   nameCol: 'name' },
  cause_code:         { table: 'lu_cause_codes',    nameCol: 'name' },
  part_group_code:    { table: 'lu_part_groups',    nameCol: 'name' },
};

type ServiceClient = ReturnType<typeof createServiceClient>;

type RawAggRow = {
  period: string | null;
  group_key: string | null;
  order_cnt: number;
  rework_cnt: number;
  rework_1st_cnt: number;
  rework_2nd_cnt: number;
  rework_3rd_cnt: number;
  work_min_sum: number;
  rework_work_min_sum: number;
};

const sanitizeFilters = (filters: AggRequest['filters']) =>
  Object.fromEntries(
    Object.entries(filters ?? {}).filter(
      ([k, v]) => DIMENSIONS.includes(k as DimensionKey) && Array.isArray(v) && v.length > 0,
    ),
  );

function toAggPoint(r: RawAggRow): AggPoint {
  return {
    period: r.period,
    groupKey: r.group_key,
    orderCnt: Number(r.order_cnt),
    reworkCnt: Number(r.rework_cnt),
    rework1stCnt: Number(r.rework_1st_cnt),
    rework2ndCnt: Number(r.rework_2nd_cnt),
    rework3rdCnt: Number(r.rework_3rd_cnt),
    workMinSum: Number(r.work_min_sum),
    reworkWorkMinSum: Number(r.rework_work_min_sum),
  };
}

export async function getReworkAgg(req: AggRequest): Promise<AggPoint[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('get_maint_rework_agg', {
    p_bucket: req.bucket ?? 'month',
    p_group_by: req.groupBy ?? null,
    p_filters: sanitizeFilters(req.filters),
    p_date_from: req.dateFrom ?? null,
    p_date_to: req.dateTo ?? null,
  });
  if (error) throw error;
  return ((data ?? []) as RawAggRow[]).map(toAggPoint);
}

// equipment MV grain 에 존재하는 디멘전만 — RPC 화이트리스트와 동일 (그 외 키는 예외 발생)
const EQUIP_DIMENSIONS: DimensionKey[] = [
  'country_code', 'customer_code', 'customer_line_code', 'branch', 'model_code', 'business_type_code',
];

export async function getChronicEquipment(
  req: Omit<AggRequest, 'bucket' | 'groupBy'> & { limit?: number },
): Promise<ChronicEquip[]> {
  const supabase = createServiceClient();
  const equipFilters = Object.fromEntries(
    Object.entries(sanitizeFilters(req.filters)).filter(([k]) =>
      EQUIP_DIMENSIONS.includes(k as DimensionKey),
    ),
  );
  const { data, error } = await supabase.rpc('get_maint_rework_equipment', {
    p_filters: equipFilters,
    p_date_from: req.dateFrom ?? null,
    p_date_to: req.dateTo ?? null,
    p_limit: req.limit ?? 50,
  });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    equipNo: String(r.equip_no),
    modelCode: (r.model_code as string) ?? null,
    countryCode: (r.country_code as string) ?? null,
    customerLineCode: (r.customer_line_code as string) ?? null,
    orderCnt: Number(r.order_cnt),
    reworkCnt: Number(r.rework_cnt),
    rework1stCnt: Number(r.rework_1st_cnt),
    rework2ndCnt: Number(r.rework_2nd_cnt),
    rework3rdCnt: Number(r.rework_3rd_cnt),
    workMinSum: Number(r.work_min_sum),
    reworkWorkMinSum: Number(r.rework_work_min_sum),
    lastReworkDate: (r.last_rework_date as string) ?? null,
  }));
}

async function loadLookupNames(
  supabase: ServiceClient,
  dim: DimensionKey,
): Promise<Map<string, string>> {
  const lu = DIM_LOOKUP[dim];
  if (!lu) return new Map();
  const { data, error } = await supabase
    .schema('lookup')
    .from(lu.table)
    .select(`code, ${lu.nameCol}`);
  if (error) throw error;
  return new Map(
    ((data ?? []) as unknown as { code: string; [k: string]: string }[]).map((r) => [
      r.code,
      r[lu.nameCol],
    ]),
  );
}

// 필터 옵션 = MV 에 실제 존재하는 값(코드)만 + 룩업 명칭 + 건수(정렬용).
// 룩업 전체를 노출하면 maint 데이터에 없는 코드가 섞여 빈 결과 필터를 유발한다.
// 캐스케이드(복합 필터): 각 디멘전의 옵션은 "자기 자신을 제외한" 활성 필터를
// 적용해 계산한다 — KR 선택 시 branch 옵션은 KR 소속만 남고, country 옵션은
// 자기 선택에 붙잡히지 않아 멀티선택이 계속 가능하다 (faceted search 표준).
export async function getFilterOptions(
  req: Omit<AggRequest, 'bucket' | 'groupBy'> = {},
): Promise<FilterOptions> {
  const supabase = createServiceClient();
  const activeFilters = sanitizeFilters(req.filters) as Partial<Record<DimensionKey, string[]>>;

  const entries = await Promise.all(
    DIMENSIONS.map(async (dim): Promise<[DimensionKey, FilterOption[]]> => {
      const { [dim]: _own, ...others } = activeFilters;
      const [agg, names] = await Promise.all([
        getReworkAgg({
          bucket: 'total',
          groupBy: dim,
          filters: others as AggRequest['filters'],
          dateFrom: req.dateFrom ?? null,
          dateTo: req.dateTo ?? null,
        }),
        loadLookupNames(supabase, dim),
      ]);
      const options = agg
        .filter((p) => p.groupKey !== null)
        .map((p) => ({
          code: p.groupKey as string,
          name: names.get(p.groupKey as string) ?? null,
          orderCnt: p.orderCnt,
        }))
        .sort((a, b) => b.orderCnt - a.orderCnt);
      return [dim, options];
    }),
  );

  return Object.fromEntries(entries) as FilterOptions;
}

const ORDER_COLUMNS =
  'order_no, work_start_date, country_code, customer_code, customer_line_code, ' +
  'model_code, equip_no, priority_code, defect_code, defect_text, cause_code, ' +
  'cause_text, module, chamber, part_group_code, total_working_time_min';

// raw.service_orders 에는 branch 컬럼이 없다 — branch(office) 필터는
// branches → lu_customer_lines 매핑을 거쳐 customer_line_code 목록으로 번역한다.
async function resolveBranchToLineCodes(
  supabase: ServiceClient,
  offices: string[],
): Promise<string[]> {
  const { data: br, error: e1 } = await supabase
    .from('branches')
    .select('customer_line_name')
    .in('office', offices);
  if (e1) throw e1;
  const names = [...new Set((br ?? []).map((r) => r.customer_line_name).filter(Boolean))];
  if (names.length === 0) return [];
  const { data: lines, error: e2 } = await supabase
    .schema('lookup')
    .from('lu_customer_lines')
    .select('code')
    .in('name', names);
  if (e2) throw e2;
  return ((lines ?? []) as { code: string }[]).map((r) => r.code);
}

export async function listOrders(req: OrdersRequest): Promise<OrdersResponse> {
  const supabase = createServiceClient();
  const page = Math.max(0, req.page ?? 0);
  const pageSize = Math.min(200, Math.max(1, req.pageSize ?? 50));

  const { branch: branchValues, ...restFilters } = sanitizeFilters(req.filters) as Partial<
    Record<DimensionKey, string[]>
  >;

  if (branchValues && branchValues.length > 0) {
    const lineCodes = await resolveBranchToLineCodes(supabase, branchValues);
    const existing = restFilters.customer_line_code;
    const merged = existing
      ? lineCodes.filter((c) => existing.includes(c))
      : lineCodes;
    if (merged.length === 0) return { rows: [], total: 0 };
    restFilters.customer_line_code = merged;
  }

  let query = supabase
    .schema('raw')
    .from('service_orders')
    .select(ORDER_COLUMNS, { count: 'exact' })
    .eq('order_type_code', 'ZCS1')
    .not('work_start_date', 'is', null);

  for (const [dim, values] of Object.entries(restFilters)) {
    query = query.in(dim, values as string[]);
  }
  if (req.reworkOnly) query = query.in('priority_code', ['6', '7', '8']);
  if (req.dateFrom) query = query.gte('work_start_date', req.dateFrom);
  if (req.dateTo) query = query.lte('work_start_date', req.dateTo);

  const { data, count, error } = await query
    .order('work_start_date', { ascending: false })
    .order('order_no', { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) throw error;

  const rows: OrderRow[] = ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
    orderNo: String(r.order_no),
    workStartDate: (r.work_start_date as string) ?? null,
    countryCode: (r.country_code as string) ?? null,
    customerCode: (r.customer_code as string) ?? null,
    customerLineCode: (r.customer_line_code as string) ?? null,
    modelCode: (r.model_code as string) ?? null,
    equipNo: (r.equip_no as string) ?? null,
    priorityCode: (r.priority_code as string) ?? null,
    defectCode: (r.defect_code as string) ?? null,
    defectText: (r.defect_text as string) ?? null,
    causeCode: (r.cause_code as string) ?? null,
    causeText: (r.cause_text as string) ?? null,
    module: (r.module as string) ?? null,
    chamber: (r.chamber as string) ?? null,
    partGroupCode: (r.part_group_code as string) ?? null,
    totalWorkingTimeMin: r.total_working_time_min === null ? null : Number(r.total_working_time_min),
  }));

  return { rows, total: count ?? 0 };
}

// 기여도 분해 (Detail 탭) — 두 기간 Δ%p 를 계층 분해. RPC 가 가법 분해를 수행하며
// (분모=전역 order 수) 요청 path 의 직계 자식만 반환한다. 응답은 자식 수만큼(수십 행).
export async function getReworkContribution(req: ContributionRequest): Promise<ContributionNode[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('get_maint_rework_contribution', {
    p_path: (req.path ?? []).filter((c) => c != null),
    p_filters: sanitizeFilters(req.filters),
    p_p0_from: monthToDateFrom(req.p0From ?? null),
    p_p0_to: monthToDateTo(req.p0To ?? null),
    p_p1_from: monthToDateFrom(req.p1From ?? null),
    p_p1_to: monthToDateTo(req.p1To ?? null),
  });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    groupKey: String(r.group_key),
    level: Number(r.level),
    delta: Number(r.delta),
    rateP0: Number(r.rate_p0),
    rateP1: Number(r.rate_p1),
    weightP0: Number(r.weight_p0),
    weightP1: Number(r.weight_p1),
    hasChildren: Boolean(r.has_children),
    orderCntP0: Number(r.order_cnt_p0),
    orderCntP1: Number(r.order_cnt_p1),
    reworkCntP0: Number(r.rework_cnt_p0),
    reworkCntP1: Number(r.rework_cnt_p1),
  }));
}
