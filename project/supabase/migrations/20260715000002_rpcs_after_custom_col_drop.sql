-- ============================================================
-- Migration: 커스텀 컬럼 제거에 따른 RPC 정리 (전제: 20260715000001 적용됨)
--
-- 1) get_maint_rework_agg          : 디멘전 화이트리스트 14 → 11
-- 2) upsert_service_orders_batch   : insert/update/no-op guard 에서 11개 컬럼 제거
-- (get_maint_rework_contribution 은 20260715000003 에서 처리)
--
-- 화이트리스트에서 module/chamber/part_group_code 를 빼지 않으면, 클라이언트가
-- 해당 키로 group_by/filter 를 보낼 때 동적 SQL 이 사라진 컬럼을 참조해 예외가 난다.
-- 반대로 임포트 RPC 에서 컬럼을 빼지 않으면 insert 자체가 실패한다.
-- 즉 20260715000001 과 이 파일은 반드시 함께 적용되어야 한다.
-- ============================================================

-- ------------------------------------------------------------
-- 1. get_maint_rework_agg — allowed 배열에서 3개 제거
-- ------------------------------------------------------------
create or replace function public.get_maint_rework_agg(
  p_bucket    text  default 'month',
  p_group_by  text  default null,
  p_filters   jsonb default '{}'::jsonb,
  p_date_from date  default null,
  p_date_to   date  default null
)
returns table(
  period date, group_key text, order_cnt bigint, rework_cnt bigint,
  rework_1st_cnt bigint, rework_2nd_cnt bigint, rework_3rd_cnt bigint,
  work_min_sum bigint, rework_work_min_sum bigint
)
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  allowed constant text[] := array[
    'country_code', 'customer_code', 'customer_line_code', 'branch', 'model_code',
    'business_type_code', 'act_type_code', 'warranty_code', 'cost_type_code',
    'defect_code', 'cause_code'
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
$function$;

grant execute on function public.get_maint_rework_agg(text, text, jsonb, date, date)
  to service_role;

-- ------------------------------------------------------------
-- 2. upsert_service_orders_batch — 11개 컬럼 제거
--    insert 목록 / values / on conflict update set / no-op guard(row(...) is
--    distinct from row(...)) 네 군데 모두에서 대칭으로 빠져야 한다.
--    billing / plant / status 는 새 CSV 에도 남아 있으므로 유지.
-- ------------------------------------------------------------
create or replace function public.upsert_service_orders_batch(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'raw', 'lookup'
as $function$
declare
  row_data jsonb;
  success_count int := 0;
  error_count int := 0;
  errors jsonb := '[]'::jsonb;
  row_idx int := 0;
begin
  for row_data in select * from jsonb_array_elements(p_rows)
  loop
    row_idx := row_idx + 1;
    begin
      insert into service_orders (
        order_no, order_status_code, order_status_name, order_type_code, order_type_name, order_title,
        equip_no, sap_equip_no, wo, equip_id,
        country_code, business_type_code, customer_code, customer_line_code, model_code,
        total_task, complete_task, status_pct, total_working_time_min,
        act_type_code, cost_type_code, warranty_code,
        created_by, created_by_name, confirmer, confirmer_name,
        priority_code, customer_contact, work_center_code,
        defect_code, defect_code_name, defect_text,
        cause_code, cause_code_name, cause_text, alarm_code,
        plan_start_date, plan_end_date, created_at, reception_date, approval_date,
        work_start_date, work_end_date,
        down_time_date, down_time_time, up_time_date, up_time_time,
        breakdown, duration, duration_unit,
        billing, plant, status
      ) values (
        row_data->>'order_no', row_data->>'order_status_code', row_data->>'order_status_name',
        nullif(row_data->>'order_type_code',''), row_data->>'order_type_name', row_data->>'order_title',
        row_data->>'equip_no', row_data->>'sap_equip_no', row_data->>'wo', row_data->>'equip_id',
        nullif(row_data->>'country_code',''), nullif(row_data->>'business_type_code',''),
        nullif(row_data->>'customer_code',''), nullif(row_data->>'customer_line_code',''),
        nullif(row_data->>'model_code',''),
        nullif(row_data->>'total_task','')::int, nullif(row_data->>'complete_task','')::int,
        nullif(row_data->>'status_pct','')::numeric, nullif(row_data->>'total_working_time_min','')::int,
        nullif(row_data->>'act_type_code',''), nullif(row_data->>'cost_type_code',''),
        nullif(row_data->>'warranty_code',''),
        row_data->>'created_by', row_data->>'created_by_name',
        row_data->>'confirmer', row_data->>'confirmer_name',
        nullif(row_data->>'priority_code',''), row_data->>'customer_contact',
        nullif(row_data->>'work_center_code',''),
        row_data->>'defect_code', row_data->>'defect_code_name', row_data->>'defect_text',
        row_data->>'cause_code', row_data->>'cause_code_name', row_data->>'cause_text',
        row_data->>'alarm_code',
        nullif(row_data->>'plan_start_date','')::date, nullif(row_data->>'plan_end_date','')::date,
        nullif(row_data->>'created_at','')::date, nullif(row_data->>'reception_date','')::date,
        nullif(row_data->>'approval_date','')::date,
        nullif(row_data->>'work_start_date','')::date, nullif(row_data->>'work_end_date','')::date,
        row_data->>'down_time_date', row_data->>'down_time_time',
        row_data->>'up_time_date', row_data->>'up_time_time',
        row_data->>'breakdown', nullif(row_data->>'duration','')::numeric, row_data->>'duration_unit',
        row_data->>'billing', row_data->>'plant', row_data->>'status'
      )
      on conflict (order_no) do update set
        order_status_code = excluded.order_status_code,
        order_status_name = excluded.order_status_name,
        order_type_code = excluded.order_type_code,
        order_type_name = excluded.order_type_name,
        order_title = excluded.order_title,
        equip_no = excluded.equip_no,
        sap_equip_no = excluded.sap_equip_no,
        wo = excluded.wo,
        equip_id = excluded.equip_id,
        country_code = excluded.country_code,
        business_type_code = excluded.business_type_code,
        customer_code = excluded.customer_code,
        customer_line_code = excluded.customer_line_code,
        model_code = excluded.model_code,
        total_task = excluded.total_task,
        complete_task = excluded.complete_task,
        status_pct = excluded.status_pct,
        total_working_time_min = excluded.total_working_time_min,
        act_type_code = excluded.act_type_code,
        cost_type_code = excluded.cost_type_code,
        warranty_code = excluded.warranty_code,
        defect_code = excluded.defect_code,
        defect_code_name = excluded.defect_code_name,
        defect_text = excluded.defect_text,
        cause_code = excluded.cause_code,
        cause_code_name = excluded.cause_code_name,
        cause_text = excluded.cause_text,
        work_start_date = excluded.work_start_date,
        work_end_date = excluded.work_end_date,
        status = excluded.status
      where row(
        service_orders.order_status_code, service_orders.order_status_name,
        service_orders.order_type_code, service_orders.order_type_name, service_orders.order_title,
        service_orders.equip_no, service_orders.sap_equip_no, service_orders.wo, service_orders.equip_id,
        service_orders.country_code, service_orders.business_type_code, service_orders.customer_code,
        service_orders.customer_line_code, service_orders.model_code, service_orders.total_task,
        service_orders.complete_task, service_orders.status_pct, service_orders.total_working_time_min,
        service_orders.act_type_code, service_orders.cost_type_code, service_orders.warranty_code,
        service_orders.defect_code, service_orders.defect_code_name, service_orders.defect_text,
        service_orders.cause_code, service_orders.cause_code_name, service_orders.cause_text,
        service_orders.work_start_date, service_orders.work_end_date,
        service_orders.status
      ) is distinct from row(
        excluded.order_status_code, excluded.order_status_name,
        excluded.order_type_code, excluded.order_type_name, excluded.order_title,
        excluded.equip_no, excluded.sap_equip_no, excluded.wo, excluded.equip_id,
        excluded.country_code, excluded.business_type_code, excluded.customer_code,
        excluded.customer_line_code, excluded.model_code, excluded.total_task,
        excluded.complete_task, excluded.status_pct, excluded.total_working_time_min,
        excluded.act_type_code, excluded.cost_type_code, excluded.warranty_code,
        excluded.defect_code, excluded.defect_code_name, excluded.defect_text,
        excluded.cause_code, excluded.cause_code_name, excluded.cause_text,
        excluded.work_start_date, excluded.work_end_date,
        excluded.status
      );
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('row', row_idx, 'order_no', row_data->>'order_no', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$function$;

select 'rpcs_after_custom_col_drop (agg + upsert) applied' as result;
