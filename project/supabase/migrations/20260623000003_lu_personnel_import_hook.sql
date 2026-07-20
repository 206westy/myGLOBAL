-- ============================================================
-- Migration: lu_personnel import 훅
-- ============================================================
-- service_tasks(d0)로 새 데이터가 import될 때마다 작업자 단위 룩업
-- lu_personnel(d1)을 자동 populate 한다.
--
-- 모든 service_tasks 쓰기는 upsert_service_tasks_batch()를 경유하므로
-- 이 함수 한 곳만 훅한다. 기존 본문(20260413000007)을 그대로 두고,
-- row 루프 종료 직후 배치 단위 set-based upsert 1회를 덧붙인다.
--
-- 매핑: worker_id←worker_id, name←worker_name,
--       company←partner_company_name, company_code←partner_company
-- 정책: 신규 worker_id는 insert. 기존 행은 빈 값만 backfill 하여
--       시딩된 ZCSR0210 권위 데이터를 덮어쓰지 않는다.

create or replace function upsert_service_tasks_batch(p_rows jsonb)
returns jsonb as $$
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
      insert into service_tasks (
        order_no, task_no, task_code, task_name, task_status,
        id_category, id_category_name, partner_company, partner_company_name,
        worker_id, worker_name, is_main, engineer_level,
        record_date, work_start_date, work_start_time, work_end_date, work_end_time,
        work_time_min, non_work_time_min, total_min, moving_time_min, time_unit, total_hour,
        act_type_code, cost_type_code, warranty_code, priority_code, work_center_code,
        equip_no, equip_id, model_code, country_code, customer_line_code,
        sap_equip_no, material_no, material_desc, wo, business_type_code,
        customer_code, order_title, status,
        plant, year, month, working_hour, worker_key, company, remark
      ) values (
        row_data->>'order_no', row_data->>'task_no',
        nullif(row_data->>'task_code',''), row_data->>'task_name', row_data->>'task_status',
        row_data->>'id_category', row_data->>'id_category_name',
        row_data->>'partner_company', row_data->>'partner_company_name',
        row_data->>'worker_id', row_data->>'worker_name',
        (row_data->>'is_main')::boolean, row_data->>'engineer_level',
        nullif(row_data->>'record_date','')::date,
        nullif(row_data->>'work_start_date','')::date, row_data->>'work_start_time',
        nullif(row_data->>'work_end_date','')::date, row_data->>'work_end_time',
        nullif(row_data->>'work_time_min','')::int,
        nullif(row_data->>'non_work_time_min','')::int,
        nullif(row_data->>'total_min','')::int,
        nullif(row_data->>'moving_time_min','')::int,
        row_data->>'time_unit',
        nullif(row_data->>'total_hour','')::numeric,
        nullif(row_data->>'act_type_code',''), nullif(row_data->>'cost_type_code',''),
        nullif(row_data->>'warranty_code',''), nullif(row_data->>'priority_code',''),
        nullif(row_data->>'work_center_code',''),
        row_data->>'equip_no', row_data->>'equip_id',
        row_data->>'model_code', row_data->>'country_code', row_data->>'customer_line_code',
        row_data->>'sap_equip_no', row_data->>'material_no', row_data->>'material_desc',
        row_data->>'wo', row_data->>'business_type_code',
        row_data->>'customer_code', row_data->>'order_title', row_data->>'status',
        row_data->>'plant', nullif(row_data->>'year','')::int,
        nullif(row_data->>'month','')::int,
        nullif(row_data->>'working_hour','')::numeric,
        row_data->>'worker_key', row_data->>'company', row_data->>'remark'
      )
      on conflict (order_no, task_no, worker_id, record_date) do update set
        task_code = excluded.task_code,
        task_name = excluded.task_name,
        task_status = excluded.task_status,
        work_start_time = excluded.work_start_time,
        work_end_time = excluded.work_end_time,
        work_time_min = excluded.work_time_min,
        non_work_time_min = excluded.non_work_time_min,
        total_min = excluded.total_min,
        moving_time_min = excluded.moving_time_min,
        total_hour = excluded.total_hour,
        working_hour = excluded.working_hour,
        status = excluded.status;
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('row', row_idx, 'order_no', row_data->>'order_no', 'error', sqlerrm);
    end;
  end loop;

  -- [lu_personnel 훅] 이번 배치의 distinct 작업자를 d1 룩업에 upsert.
  -- 신규 worker_id insert / 기존 행은 빈 값만 backfill.
  insert into lu_personnel (worker_id, name, company, company_code)
  select distinct on (r.worker_id)
    r.worker_id,
    nullif(r.worker_name, ''),
    nullif(r.partner_company_name, ''),
    nullif(r.partner_company, '')
  from jsonb_to_recordset(p_rows)
    as r(worker_id text, worker_name text, partner_company_name text, partner_company text)
  where nullif(r.worker_id, '') is not null
    and nullif(r.worker_name, '') is not null
  order by r.worker_id
  on conflict (worker_id) do update set
    name         = coalesce(nullif(lu_personnel.name, ''), excluded.name),
    company      = coalesce(lu_personnel.company,          excluded.company),
    company_code = coalesce(lu_personnel.company_code,     excluded.company_code);

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$$ language plpgsql;
