-- ============================================================
-- Migration: Maint Rework MVs + read RPCs (Maint Quality dashboard)
--
-- 배경:
--   - maint order = raw.service_orders.order_type_code 'ZCS1' (Maintenance)
--   - 리워크 판별은 priority_code 기반이 유일하게 신뢰 가능:
--       '5' = Normal Work, '6' = 1st Rework, '7' = 2nd Rework, '8' = 3rd Rework
--     (raw.service_orders.rework boolean 은 전 행 NULL — CSV 미제공.
--      rework_check text 는 priority 6~8 과 정확히 일치하지만 NULL 70행 존재)
--   - 기존 MV 2개(mv_monthly_part_stats, mv_equipment_monthly_summary)가
--     `rework = true` 로 세고 있어 rework_count/rework_rate 가 항상 0 인
--     버그가 있었다 → 본 마이그레이션에서 priority 기반으로 함께 수정.
--
-- 신설:
--   1. maint_is_rework(text)          — 리워크 판별 단일 진실 공급원(immutable)
--   2. mv_maint_rework_monthly        — month × 필터 디멘전 grain, 가산 측정값
--   3. mv_maint_rework_equipment      — equip_no × month grain (만성설비 분석)
--   4. get_maint_rework_agg(...)      — 화이트리스트 group-by 동적 집계 RPC
--   5. get_maint_rework_equipment(...)— 설비 단위 반복 리워크 랭킹 RPC
--   6. refresh_all_materialized_views() 재정의 (MV 4개)
--
-- 접근 규칙 (schema_split 불변식 준수):
--   - MV 는 public, 역할에 SELECT 부여 (raw 원본은 기존대로 읽기 전용)
--   - 읽기 RPC EXECUTE 는 service_role 만 (BFF 경유) — restrict_write_rpc_execute 와 일관
-- ============================================================

-- ------------------------------------------------------------
-- 1. 리워크 판별 단일 정의
-- ------------------------------------------------------------
create or replace function maint_is_rework(p_priority_code text)
returns boolean
language sql
immutable
as $$
  select p_priority_code in ('6', '7', '8')
$$;

comment on function maint_is_rework(text) is
  '리워크 판별 단일 정의: priority_code 6=1st/7=2nd/8=3rd Rework. (rework boolean 컬럼은 전 행 NULL 이라 사용 금지)';

-- ------------------------------------------------------------
-- 2. mv_maint_rework_monthly
--    grain: month × 필터 디멘전 13개 (실측 36,329행 / 원본 43,447행)
--    측정값은 전부 가산(additive) — 어떤 필터·그룹 조합에도 재집계 가능.
--    (distinct 설비 수는 가산 불가 → mv_maint_rework_equipment 로 분리)
-- ------------------------------------------------------------
drop materialized view if exists mv_maint_rework_monthly;

create materialized view mv_maint_rework_monthly as
select
  date_trunc('month', so.work_start_date)::date as month,
  so.country_code,
  so.customer_code,
  so.customer_line_code,
  so.model_code,
  so.business_type_code,
  so.act_type_code,
  so.warranty_code,
  so.cost_type_code,
  so.defect_code,
  so.cause_code,
  so.module,
  so.chamber,
  so.part_group_code,

  count(*)                                                            as order_cnt,
  count(*) filter (where maint_is_rework(so.priority_code))           as rework_cnt,
  count(*) filter (where so.priority_code = '6')                      as rework_1st_cnt,
  count(*) filter (where so.priority_code = '7')                      as rework_2nd_cnt,
  count(*) filter (where so.priority_code = '8')                      as rework_3rd_cnt,
  coalesce(sum(so.total_working_time_min), 0)::bigint                 as work_min_sum,
  coalesce(sum(so.total_working_time_min)
    filter (where maint_is_rework(so.priority_code)), 0)::bigint      as rework_work_min_sum

from raw.service_orders so
where so.order_type_code = 'ZCS1'
  and so.work_start_date is not null
group by 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14;

create unique index idx_mv_mrm on mv_maint_rework_monthly (
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(model_code, ''),
  coalesce(business_type_code, ''), coalesce(act_type_code, ''),
  coalesce(warranty_code, ''), coalesce(cost_type_code, ''),
  coalesce(defect_code, ''), coalesce(cause_code, ''),
  coalesce(module, ''), coalesce(chamber, ''),
  coalesce(part_group_code, '')
);

-- ------------------------------------------------------------
-- 3. mv_maint_rework_equipment
--    grain: equip_no × month (+ 필터용 디멘전). 만성(반복) 리워크 설비 분석.
-- ------------------------------------------------------------
drop materialized view if exists mv_maint_rework_equipment;

create materialized view mv_maint_rework_equipment as
select
  so.equip_no,
  date_trunc('month', so.work_start_date)::date as month,
  so.country_code,
  so.customer_code,
  so.customer_line_code,
  so.model_code,
  so.business_type_code,

  count(*)                                                            as order_cnt,
  count(*) filter (where maint_is_rework(so.priority_code))           as rework_cnt,
  count(*) filter (where so.priority_code = '6')                      as rework_1st_cnt,
  count(*) filter (where so.priority_code = '7')                      as rework_2nd_cnt,
  count(*) filter (where so.priority_code = '8')                      as rework_3rd_cnt,
  coalesce(sum(so.total_working_time_min), 0)::bigint                 as work_min_sum,
  coalesce(sum(so.total_working_time_min)
    filter (where maint_is_rework(so.priority_code)), 0)::bigint      as rework_work_min_sum,
  max(so.work_start_date) filter (where maint_is_rework(so.priority_code))
                                                                      as last_rework_date

from raw.service_orders so
where so.order_type_code = 'ZCS1'
  and so.work_start_date is not null
  and so.equip_no is not null
group by 1, 2, 3, 4, 5, 6, 7;

create unique index idx_mv_mre on mv_maint_rework_equipment (
  equip_no,
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(model_code, ''),
  coalesce(business_type_code, '')
);

grant select on mv_maint_rework_monthly, mv_maint_rework_equipment
  to anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 4. get_maint_rework_agg — 동적 집계 RPC
--    p_bucket   : 'month'(시계열) | 'total'(기간 전체 1행/그룹)
--    p_group_by : 화이트리스트 디멘전 or NULL(전체 합계)
--    p_filters  : {"country_code":["KR","TW"], "model_code":["33"], ...}
--                 (빈 배열 = 전체 취급)
--    응답은 그룹 수만큼(수십 행 이하) — PostgREST max-rows 제한과 무관.
-- ------------------------------------------------------------
create or replace function get_maint_rework_agg(
  p_bucket    text  default 'month',
  p_group_by  text  default null,
  p_filters   jsonb default '{}'::jsonb,
  p_date_from date  default null,
  p_date_to   date  default null
)
returns table (
  period              date,
  group_key           text,
  order_cnt           bigint,
  rework_cnt          bigint,
  rework_1st_cnt      bigint,
  rework_2nd_cnt      bigint,
  rework_3rd_cnt      bigint,
  work_min_sum        bigint,
  rework_work_min_sum bigint
)
language plpgsql
stable
set search_path = public
as $$
declare
  allowed constant text[] := array[
    'country_code', 'customer_code', 'customer_line_code', 'model_code',
    'business_type_code', 'act_type_code', 'warranty_code', 'cost_type_code',
    'defect_code', 'cause_code', 'module', 'chamber', 'part_group_code'
  ];
  where_sql   text := 'true';
  group_cols  text[] := '{}';
  group_sql   text := '';
  k           text;
  vals        text[];
begin
  if p_bucket not in ('month', 'total') then
    raise exception 'invalid bucket: %', p_bucket;
  end if;
  if p_group_by is not null and not (p_group_by = any (allowed)) then
    raise exception 'invalid group_by: %', p_group_by;
  end if;

  for k in select jsonb_object_keys(p_filters) loop
    if not (k = any (allowed)) then
      raise exception 'invalid filter key: %', k;
    end if;
    select coalesce(array_agg(v), '{}') into vals
    from jsonb_array_elements_text(p_filters -> k) v;
    if array_length(vals, 1) is null then
      continue; -- 빈 배열 = All
    end if;
    where_sql := where_sql || format(' and %I = any (%L::text[])', k, vals);
  end loop;

  if p_date_from is not null then
    where_sql := where_sql || format(' and month >= %L::date', p_date_from);
  end if;
  if p_date_to is not null then
    where_sql := where_sql || format(' and month <= %L::date', p_date_to);
  end if;

  if p_bucket = 'month' then
    group_cols := group_cols || 'month'::text;
  end if;
  if p_group_by is not null then
    group_cols := group_cols || quote_ident(p_group_by);
  end if;
  if array_length(group_cols, 1) is not null then
    group_sql := 'group by ' || array_to_string(group_cols, ', ');
  end if;

  return query execute format(
    'select %s as period, %s as group_key,
       sum(order_cnt)::bigint, sum(rework_cnt)::bigint,
       sum(rework_1st_cnt)::bigint, sum(rework_2nd_cnt)::bigint,
       sum(rework_3rd_cnt)::bigint,
       sum(work_min_sum)::bigint, sum(rework_work_min_sum)::bigint
     from mv_maint_rework_monthly
     where %s
     %s
     order by 1 nulls first, 2 nulls first',
    case when p_bucket = 'month' then 'month' else 'null::date' end,
    case when p_group_by is null then 'null::text' else quote_ident(p_group_by) end,
    where_sql,
    group_sql
  );
end;
$$;

-- ------------------------------------------------------------
-- 5. get_maint_rework_equipment — 만성설비 랭킹 RPC
-- ------------------------------------------------------------
create or replace function get_maint_rework_equipment(
  p_filters   jsonb default '{}'::jsonb,
  p_date_from date  default null,
  p_date_to   date  default null,
  p_limit     int   default 50
)
returns table (
  equip_no            text,
  model_code          text,
  country_code        text,
  customer_line_code  text,
  order_cnt           bigint,
  rework_cnt          bigint,
  rework_1st_cnt      bigint,
  rework_2nd_cnt      bigint,
  rework_3rd_cnt      bigint,
  work_min_sum        bigint,
  rework_work_min_sum bigint,
  last_rework_date    date
)
language plpgsql
stable
set search_path = public
as $$
declare
  allowed constant text[] := array[
    'country_code', 'customer_code', 'customer_line_code',
    'model_code', 'business_type_code'
  ];
  where_sql text := 'true';
  k         text;
  vals      text[];
begin
  for k in select jsonb_object_keys(p_filters) loop
    if not (k = any (allowed)) then
      raise exception 'invalid filter key: %', k;
    end if;
    select coalesce(array_agg(v), '{}') into vals
    from jsonb_array_elements_text(p_filters -> k) v;
    if array_length(vals, 1) is null then
      continue;
    end if;
    where_sql := where_sql || format(' and %I = any (%L::text[])', k, vals);
  end loop;

  if p_date_from is not null then
    where_sql := where_sql || format(' and month >= %L::date', p_date_from);
  end if;
  if p_date_to is not null then
    where_sql := where_sql || format(' and month <= %L::date', p_date_to);
  end if;

  return query execute format(
    'select equip_no,
       max(model_code), max(country_code), max(customer_line_code),
       sum(order_cnt)::bigint, sum(rework_cnt)::bigint,
       sum(rework_1st_cnt)::bigint, sum(rework_2nd_cnt)::bigint,
       sum(rework_3rd_cnt)::bigint,
       sum(work_min_sum)::bigint, sum(rework_work_min_sum)::bigint,
       max(last_rework_date)
     from mv_maint_rework_equipment
     where %s
     group by equip_no
     having sum(rework_cnt) > 0
     order by sum(rework_cnt) desc, sum(order_cnt) desc
     limit %s',
    where_sql,
    greatest(1, least(p_limit, 500))
  );
end;
$$;

revoke execute on function get_maint_rework_agg(text, text, jsonb, date, date)
  from public, anon, authenticated;
grant execute on function get_maint_rework_agg(text, text, jsonb, date, date)
  to service_role;

revoke execute on function get_maint_rework_equipment(jsonb, date, date, int)
  from public, anon, authenticated;
grant execute on function get_maint_rework_equipment(jsonb, date, date, int)
  to service_role;

-- ------------------------------------------------------------
-- 6. 기존 MV 리워크 버그 수정 (rework = true → maint_is_rework)
--    현행 라이브 정의를 그대로 유지하고 리워크 술어만 교체.
-- ------------------------------------------------------------
drop materialized view if exists mv_monthly_part_stats;

create materialized view mv_monthly_part_stats as
select
  model_code,
  customer_line_code,
  part_group_code,
  date_trunc('month', work_start_date)::date as month,
  count(*) as call_count,
  count(*) filter (where maint_is_rework(priority_code)) as rework_count,
  round(
    count(*) filter (where maint_is_rework(priority_code))::numeric
    / nullif(count(*), 0)::numeric * 100, 2
  ) as rework_rate,
  round(avg(total_working_time_min), 1) as avg_work_time_min,
  count(distinct equip_no) as affected_equip_count
from raw.service_orders so
where work_start_date is not null and part_group_code is not null
group by 1, 2, 3, 4;

create unique index idx_mv_mps on mv_monthly_part_stats (
  coalesce(model_code, ''), coalesce(customer_line_code, ''),
  coalesce(part_group_code, ''), coalesce(month, '1970-01-01'::date)
);

drop materialized view if exists mv_equipment_monthly_summary;

create materialized view mv_equipment_monthly_summary as
select
  so.equip_no,
  e.model_code,
  e.country_code,
  e.customer_line_code,
  date_trunc('month', so.work_start_date)::date as month,
  count(*) as total_calls,
  count(*) filter (where maint_is_rework(so.priority_code)) as rework_calls,
  round(avg(so.total_working_time_min), 1) as avg_work_time,
  count(distinct so.defect_code) as unique_defect_codes,
  count(distinct so.cause_code) as unique_cause_codes,
  string_agg(distinct so.module, ',' order by so.module) as affected_modules
from raw.service_orders so
join raw.equipment e on so.equip_no = e.equip_no
where so.work_start_date is not null
group by 1, 2, 3, 4, 5;

create unique index idx_mv_ems on mv_equipment_monthly_summary (equip_no, month,
  coalesce(model_code, ''), coalesce(country_code, ''), coalesce(customer_line_code, ''));

grant select on mv_monthly_part_stats, mv_equipment_monthly_summary
  to anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 7. refresh_all_materialized_views 재정의 (4 MV)
-- ------------------------------------------------------------
create or replace function refresh_all_materialized_views()
returns void
language plpgsql
set search_path = public, raw, lookup
as $$
begin
  refresh materialized view mv_monthly_part_stats;
  refresh materialized view mv_equipment_monthly_summary;
  refresh materialized view mv_maint_rework_monthly;
  refresh materialized view mv_maint_rework_equipment;
end;
$$;

select 'mv_maint_rework migration applied' as result;
