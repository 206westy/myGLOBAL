-- ============================================================
-- Migration: Maint Rework 기여도 분해 RPC (Detail 탭 — Waterfall/Pareto)
--
-- 배경 (PRD doc/prd-maintq.md):
--   두 기간 P0(비교 기준)·P1(현재)의 Maint Rework 변화량(Δ%p)을
--   국가 → 브랜치 → 모델 → 결함(defect) 4계층으로 가법 분해한다.
--   레벨당 lazy load — 요청 path 의 "직계 자식"만 반환한다.
--
-- 분모 정의 (PRD §4.3 확정): **order 수** — rate = rework_cnt / order_cnt.
--   기존 Overview/Drivers 화면의 rework_rate 정의와 동일 → Detail 탭의
--   Δ_total 이 헤드라인 지표 변화와 정확히 일치(연속성).
--
-- 가법 분해 (PRD §4.2):
--   기간 t 의 전역 order 수를 OC_t 라 할 때, 노드 n 의 기여(%p)는
--       contribution(n) = 100 · ( rework_cnt_p1(n)/OC1 − rework_cnt_p0(n)/OC0 )
--                       = 100 · ( weight_p1·rate_p1 − weight_p0·rate_p0 )
--     weight_t(n) = order_cnt_t(n) / OC_t   (전역 비중)
--     rate_t(n)   = rework_cnt_t(n) / order_cnt_t(n)
--   전역(OC_t) 기준 가중이라 어느 레벨에서든 자식 기여의 합 = 부모 기여,
--   최상위에서 Σ = globalRate1 − globalRate0 = Δ_total (불변식 자동 성립).
--
-- 계층 매핑 (MV mv_maint_rework_monthly 컬럼 사용):
--   L1 country_code → L2 branch → L3 model_code → L4 defect_code(리프)
--
-- 접근 규칙: 읽기 전용 RPC. EXECUTE 는 service_role(BFF 경유)만.
-- ============================================================

create or replace function get_maint_rework_contribution(
  p_path      text[] default '{}',   -- 드릴 경로 코드 [country, branch, model]
  p_filters   jsonb  default '{}'::jsonb,
  p_p0_from   date   default null,   -- 비교 기준 기간(월 first-of-month, 포함)
  p_p0_to     date   default null,
  p_p1_from   date   default null,   -- 현재 기간
  p_p1_to     date   default null
)
returns table (
  group_key      text,
  level          int,
  delta          numeric,   -- 기여도 %p (전역 Δ 기준)
  rate_p0        numeric,   -- 노드 리워크율 % (P0)
  rate_p1        numeric,
  weight_p0      numeric,   -- 전역 order 비중 (P0)
  weight_p1      numeric,
  has_children   boolean,
  order_cnt_p0   bigint,
  order_cnt_p1   bigint,
  rework_cnt_p0  bigint,
  rework_cnt_p1  bigint
)
language plpgsql
stable
set search_path = public
as $$
declare
  levels     constant text[] := array['country_code', 'branch', 'model_code', 'defect_code'];
  filter_allowed constant text[] := array[
    'country_code', 'customer_code', 'customer_line_code', 'branch', 'model_code',
    'business_type_code', 'act_type_code', 'warranty_code', 'cost_type_code',
    'defect_code', 'cause_code', 'module', 'chamber', 'part_group_code'
  ];
  depth      int := coalesce(array_length(p_path, 1), 0);
  child_dim  text;
  child_lvl  int;
  is_leaf    boolean;
  path_sql   text := 'true';
  filter_sql text := 'true';
  span_sql   text;
  k          text;
  vals       text[];
  i          int;
  oc0        bigint;
  oc1        bigint;
begin
  -- 리프(defect) 도달 → 자식 없음
  if depth >= array_length(levels, 1) then
    return;
  end if;

  child_lvl := depth + 1;
  child_dim := levels[child_lvl];
  is_leaf   := child_lvl = array_length(levels, 1);  -- 자식이 defect 이면 리프

  -- 드릴 경로: levels[i] = p_path[i]
  for i in 1 .. depth loop
    path_sql := path_sql || format(' and %I = %L', levels[i], p_path[i]);
  end loop;

  -- 전역 필터 (path 와 무관하게 전역 총계·자식 모두에 적용)
  for k in select jsonb_object_keys(p_filters) loop
    if not (k = any (filter_allowed)) then
      raise exception 'invalid filter key: %', k;
    end if;
    select coalesce(array_agg(v), '{}') into vals
    from jsonb_array_elements_text(p_filters -> k) v;
    if array_length(vals, 1) is null then
      continue;  -- 빈 배열 = All
    end if;
    filter_sql := filter_sql || format(' and %I = any (%L::text[])', k, vals);
  end loop;

  -- 두 기간을 아우르는 month 범위 (스캔 최소화)
  span_sql := format(
    ' and month >= least(%L::date, %L::date) and month <= greatest(%L::date, %L::date)',
    p_p0_from, p_p1_from, p_p0_to, p_p1_to
  );

  -- 전역 order 총계 (weight/Δ 분모) — 필터만 적용, path 제외
  execute format(
    'select
       coalesce(sum(order_cnt) filter (where month >= %L::date and month <= %L::date), 0),
       coalesce(sum(order_cnt) filter (where month >= %L::date and month <= %L::date), 0)
     from mv_maint_rework_monthly
     where %s %s',
    p_p0_from, p_p0_to, p_p1_from, p_p1_to, filter_sql, span_sql
  ) into oc0, oc1;

  return query execute format(
    $q$
    with child as (
      select
        %I::text as gk,
        coalesce(sum(order_cnt)  filter (where month >= %L::date and month <= %L::date), 0)::bigint as oc0,
        coalesce(sum(rework_cnt) filter (where month >= %L::date and month <= %L::date), 0)::bigint as rc0,
        coalesce(sum(order_cnt)  filter (where month >= %L::date and month <= %L::date), 0)::bigint as oc1,
        coalesce(sum(rework_cnt) filter (where month >= %L::date and month <= %L::date), 0)::bigint as rc1
      from mv_maint_rework_monthly
      where %s and %s %s
      group by %I
    )
    select
      gk as group_key,
      %s::int as level,
      round( ( case when %s > 0 then rc1::numeric / %s else 0 end
             - case when %s > 0 then rc0::numeric / %s else 0 end ) * 100, 4) as delta,
      round( case when oc0 > 0 then rc0::numeric / oc0 * 100 else 0 end, 2) as rate_p0,
      round( case when oc1 > 0 then rc1::numeric / oc1 * 100 else 0 end, 2) as rate_p1,
      round( case when %s > 0 then oc0::numeric / %s else 0 end, 6) as weight_p0,
      round( case when %s > 0 then oc1::numeric / %s else 0 end, 6) as weight_p1,
      %L::boolean as has_children,
      oc0 as order_cnt_p0,
      oc1 as order_cnt_p1,
      rc0 as rework_cnt_p0,
      rc1 as rework_cnt_p1
    from child
    where gk is not null and (oc0 > 0 or oc1 > 0)
    order by delta desc
    $q$,
    child_dim,
    p_p0_from, p_p0_to,   -- oc0
    p_p0_from, p_p0_to,   -- rc0
    p_p1_from, p_p1_to,   -- oc1
    p_p1_from, p_p1_to,   -- rc1
    path_sql, filter_sql, span_sql,
    child_dim,
    child_lvl,
    oc1, oc1,             -- delta P1 term
    oc0, oc0,             -- delta P0 term
    oc0, oc0,             -- weight_p0
    oc1, oc1,             -- weight_p1
    not is_leaf
  );
end;
$$;

comment on function get_maint_rework_contribution(text[], jsonb, date, date, date, date) is
  'Maint Rework 기여도 가법 분해(전역 Δ%p 기준): 요청 path 의 직계 자식별 기여를 반환. 계층 country→branch→model_code→defect_code. 분모=order 수.';

revoke execute on function get_maint_rework_contribution(text[], jsonb, date, date, date, date)
  from public, anon, authenticated;
grant execute on function get_maint_rework_contribution(text[], jsonb, date, date, date, date)
  to service_role;

select 'get_maint_rework_contribution migration applied' as result;
