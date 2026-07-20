-- ============================================================
-- Migration: Maint Rework MV 에 branch 디멘전 추가
--
-- 배경: 브랜치 전용 lu_* 룩업은 없다. 브랜치는 D2 `public.branches`
--   (customer_line_name → office 33개) 매핑으로만 존재하며,
--   lu_customer_lines.name = branches.customer_line_name 조인으로
--   maint order 의 98.0% 가 브랜치를 얻는다 (2026-07-07 실측).
--
-- 방법: MV 재생성 시 customer_line → branches.office 를 `branch` 컬럼으로
--   비정규화 + 집계 RPC 화이트리스트에 'branch' 추가.
--   branches 는 관리자 화면에서 수정되는 D2 테이블이므로, 매핑 변경은
--   다음 MV refresh(임포트 후 자동) 때 반영된다.
--   ⚠ customer_line_name 이 중복 행이어도 카운트가 부풀지 않도록
--   distinct on 으로 1:1 매핑을 강제한다.
-- ============================================================

-- ------------------------------------------------------------
-- 1. mv_maint_rework_monthly 재생성 (+branch)
-- ------------------------------------------------------------
drop materialized view if exists mv_maint_rework_monthly;

create materialized view mv_maint_rework_monthly as
with branch_map as (
  select distinct on (b.customer_line_name)
    b.customer_line_name, b.office
  from public.branches b
  where b.office is not null
  order by b.customer_line_name, b.updated_at desc
)
select
  date_trunc('month', so.work_start_date)::date as month,
  so.country_code,
  so.customer_code,
  so.customer_line_code,
  bm.office as branch,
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
left join lookup.lu_customer_lines l on l.code = so.customer_line_code
left join branch_map bm on bm.customer_line_name = l.name
where so.order_type_code = 'ZCS1'
  and so.work_start_date is not null
group by 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15;

create unique index idx_mv_mrm on mv_maint_rework_monthly (
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(branch, ''),
  coalesce(model_code, ''),
  coalesce(business_type_code, ''), coalesce(act_type_code, ''),
  coalesce(warranty_code, ''), coalesce(cost_type_code, ''),
  coalesce(defect_code, ''), coalesce(cause_code, ''),
  coalesce(module, ''), coalesce(chamber, ''),
  coalesce(part_group_code, '')
);

-- ------------------------------------------------------------
-- 2. mv_maint_rework_equipment 재생성 (+branch)
-- ------------------------------------------------------------
drop materialized view if exists mv_maint_rework_equipment;

create materialized view mv_maint_rework_equipment as
with branch_map as (
  select distinct on (b.customer_line_name)
    b.customer_line_name, b.office
  from public.branches b
  where b.office is not null
  order by b.customer_line_name, b.updated_at desc
)
select
  so.equip_no,
  date_trunc('month', so.work_start_date)::date as month,
  so.country_code,
  so.customer_code,
  so.customer_line_code,
  bm.office as branch,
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
left join lookup.lu_customer_lines l on l.code = so.customer_line_code
left join branch_map bm on bm.customer_line_name = l.name
where so.order_type_code = 'ZCS1'
  and so.work_start_date is not null
  and so.equip_no is not null
group by 1, 2, 3, 4, 5, 6, 7, 8;

create unique index idx_mv_mre on mv_maint_rework_equipment (
  equip_no,
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(branch, ''),
  coalesce(model_code, ''), coalesce(business_type_code, '')
);

grant select on mv_maint_rework_monthly, mv_maint_rework_equipment
  to anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 3. RPC 화이트리스트에 'branch' 추가 (본문 동일, allowed 만 변경)
--    create or replace 는 기존 EXECUTE 권한(service_role)을 보존한다.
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
    'country_code', 'customer_code', 'customer_line_code', 'branch', 'model_code',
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
    'country_code', 'customer_code', 'customer_line_code', 'branch',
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

select 'mv_maint_rework_branch migration applied' as result;
