-- ============================================================
-- Migration: service_tasks / part_usage 콘텐츠 해시 식별 + 중복 정리
-- ============================================================
-- 문제: 두 테이블은 자연키에 NULL 이 끼어(특히 service_tasks.record_date 100% NULL)
--       ON CONFLICT dedup 이 깨져 재임포트마다 행이 중복 누적됐다.
--       또한 단일 import 안에서도 작은 자연키로는 행을 유일하게 구별할 수 없다.
-- 해결: 행 전체 업무컬럼의 md5(content_hash)로 식별한다.
--       - 완전 동일 행만 중복으로 보고 최신(imported_at) 1행만 남긴다.
--       - 향후 임포트는 ON CONFLICT(content_hash) DO NOTHING → 동일 행 재임포트 시 0건(멱등).
--       - 해시는 RPC(jsonb 입력)와 정리 백필(컬럼 입력)이 같은 함수를 호출해 일치를 보장.
--         각 타입을 결정적으로 정규화(date→ISO, numeric→trim_scale, null→'')한다.

-- ────────────────────────────────────────
-- 1. content_hash 컬럼 (평컬럼: 인덱스 immutability 이슈 회피)
-- ────────────────────────────────────────
alter table service_tasks add column if not exists content_hash text;
alter table part_usage    add column if not exists content_hash text;

-- ────────────────────────────────────────
-- 2. 공유 해시 함수 (jsonb → md5)
--    입력 jsonb 는 임포트 raw row 또는 to_jsonb(저장행) 둘 다 허용.
--    ->> 로 텍스트화 후 타입별 정규화하여 양쪽 표현을 동일 canonical 로 맞춘다.
-- ────────────────────────────────────────
create or replace function service_task_content_hash(r jsonb)
returns text language sql stable as $$
  select md5(concat_ws(chr(31),
    coalesce(r->>'order_no',''),
    coalesce(r->>'task_no',''),
    coalesce(r->>'task_code',''),
    coalesce(r->>'task_name',''),
    coalesce(r->>'task_status',''),
    coalesce(r->>'id_category',''),
    coalesce(r->>'id_category_name',''),
    coalesce(r->>'partner_company',''),
    coalesce(r->>'partner_company_name',''),
    coalesce(r->>'worker_id',''),
    coalesce(r->>'worker_name',''),
    coalesce((nullif(r->>'is_main','')::boolean)::text,''),
    coalesce(r->>'engineer_level',''),
    coalesce(to_char(nullif(r->>'record_date','')::date,'YYYY-MM-DD'),''),
    coalesce(to_char(nullif(r->>'work_start_date','')::date,'YYYY-MM-DD'),''),
    coalesce(r->>'work_start_time',''),
    coalesce(to_char(nullif(r->>'work_end_date','')::date,'YYYY-MM-DD'),''),
    coalesce(r->>'work_end_time',''),
    coalesce((nullif(r->>'work_time_min','')::int)::text,''),
    coalesce((nullif(r->>'non_work_time_min','')::int)::text,''),
    coalesce((nullif(r->>'total_min','')::int)::text,''),
    coalesce((nullif(r->>'moving_time_min','')::int)::text,''),
    coalesce(r->>'time_unit',''),
    coalesce(trim_scale(nullif(r->>'total_hour','')::numeric(6,2))::text,''),
    coalesce(r->>'act_type_code',''),
    coalesce(r->>'cost_type_code',''),
    coalesce(r->>'warranty_code',''),
    coalesce(r->>'priority_code',''),
    coalesce(r->>'work_center_code',''),
    coalesce(r->>'equip_no',''),
    coalesce(r->>'equip_id',''),
    coalesce(r->>'model_code',''),
    coalesce(r->>'country_code',''),
    coalesce(r->>'customer_line_code',''),
    coalesce(r->>'sap_equip_no',''),
    coalesce(r->>'material_no',''),
    coalesce(r->>'material_desc',''),
    coalesce(r->>'wo',''),
    coalesce(r->>'business_type_code',''),
    coalesce(r->>'customer_code',''),
    coalesce(r->>'order_title',''),
    coalesce(r->>'status',''),
    coalesce(r->>'plant',''),
    coalesce((nullif(r->>'year','')::int)::text,''),
    coalesce((nullif(r->>'month','')::int)::text,''),
    coalesce(trim_scale(nullif(r->>'working_hour','')::numeric(6,2))::text,''),
    coalesce(r->>'worker_key',''),
    coalesce(r->>'company',''),
    coalesce(r->>'remark','')
  ))
$$;

create or replace function part_usage_content_hash(r jsonb)
returns text language sql stable as $$
  select md5(concat_ws(chr(31),
    coalesce(r->>'order_no',''),
    coalesce(r->>'part_no',''),
    coalesce(r->>'part_name',''),
    coalesce(r->>'part_spec',''),
    coalesce(r->>'part_model',''),
    coalesce((nullif(r->>'is_key_part','')::boolean)::text,''),
    coalesce((nullif(r->>'is_return','')::boolean)::text,''),
    coalesce((nullif(r->>'used_qty','')::int)::text,''),
    coalesce(r->>'unit',''),
    coalesce(r->>'serial_number',''),
    coalesce(trim_scale(nullif(r->>'rf_time_new','')::numeric)::text,''),
    coalesce(r->>'location_group',''),
    coalesce(r->>'location_code',''),
    coalesce(r->>'location_desc',''),
    coalesce(r->>'damage_group',''),
    coalesce(r->>'damage_code',''),
    coalesce(r->>'damage_desc',''),
    coalesce(r->>'activity_group',''),
    coalesce(r->>'activity_code',''),
    coalesce(r->>'activity_desc',''),
    coalesce(r->>'material_group_new',''),
    coalesce(r->>'material_group_new_name',''),
    coalesce(r->>'material_group_old',''),
    coalesce(r->>'material_group_old_name',''),
    coalesce(r->>'changed_part_no',''),
    coalesce(r->>'changed_part_name',''),
    coalesce(r->>'changed_part_spec',''),
    coalesce((nullif(r->>'changed_key','')::boolean)::text,''),
    coalesce((nullif(r->>'changed_return','')::boolean)::text,''),
    coalesce(r->>'changed_part_model',''),
    coalesce((nullif(r->>'changed_qty','')::int)::text,''),
    coalesce(r->>'changed_unit',''),
    coalesce(r->>'changed_serial',''),
    coalesce(trim_scale(nullif(r->>'rf_time_old','')::numeric)::text,''),
    coalesce(r->>'part_path',''),
    coalesce(r->>'usage_type',''),
    coalesce(r->>'supply_type',''),
    coalesce(r->>'supply_desc',''),
    coalesce(r->>'as_bom_check',''),
    coalesce(r->>'equip_no',''),
    coalesce(r->>'equip_id',''),
    coalesce(r->>'model_code',''),
    coalesce(r->>'country_code',''),
    coalesce(r->>'customer_line_code',''),
    coalesce(r->>'business_type_code',''),
    coalesce(r->>'platform_code',''),
    coalesce(r->>'segment_code',''),
    coalesce(r->>'wo',''),
    coalesce(to_char(nullif(r->>'usage_date','')::date,'YYYY-MM-DD'),''),
    coalesce(to_char(nullif(r->>'approved_date','')::date,'YYYY-MM-DD'),''),
    coalesce(r->>'warranty_code',''),
    coalesce(to_char(nullif(r->>'warranty_start','')::date,'YYYY-MM-DD'),''),
    coalesce(to_char(nullif(r->>'warranty_end','')::date,'YYYY-MM-DD'),''),
    coalesce(r->>'sales_mode_code',''),
    coalesce(r->>'created_by',''),
    coalesce(r->>'created_by_name',''),
    coalesce(r->>'order_status_code',''),
    coalesce(r->>'order_title',''),
    coalesce(r->>'task_no',''),
    coalesce(r->>'task_code',''),
    coalesce(r->>'task_name',''),
    coalesce(r->>'plant',''),
    coalesce(r->>'remark','')
  ))
$$;

-- ────────────────────────────────────────
-- 3. 기존 행 content_hash 백필
-- ────────────────────────────────────────
update service_tasks t set content_hash = service_task_content_hash(to_jsonb(t));
update part_usage    t set content_hash = part_usage_content_hash(to_jsonb(t));

-- ────────────────────────────────────────
-- 4. 중복 정리 — content_hash 그룹별 최신(imported_at desc, id desc) 1행만 유지
-- ────────────────────────────────────────
delete from service_tasks t using (
  select id from (
    select id, row_number() over (
      partition by content_hash order by imported_at desc nulls last, id desc
    ) rn from service_tasks
  ) s where rn > 1
) d where t.id = d.id;

delete from part_usage t using (
  select id from (
    select id, row_number() over (
      partition by content_hash order by imported_at desc nulls last, id desc
    ) rn from part_usage
  ) s where rn > 1
) d where t.id = d.id;

-- ────────────────────────────────────────
-- 5. 기존(붕괴된) 자연키 유니크 제약 제거
-- ────────────────────────────────────────
alter table service_tasks drop constraint if exists service_tasks_order_no_task_no_worker_id_record_date_key;
alter table part_usage    drop constraint if exists part_usage_order_no_part_no_task_no_location_code_usage_dat_key;

-- ────────────────────────────────────────
-- 6. content_hash NOT NULL + 유니크 인덱스
-- ────────────────────────────────────────
alter table service_tasks alter column content_hash set not null;
alter table part_usage    alter column content_hash set not null;

create unique index if not exists service_tasks_content_hash_key on service_tasks(content_hash);
create unique index if not exists part_usage_content_hash_key    on part_usage(content_hash);

-- ────────────────────────────────────────
-- 7. upsert_service_tasks_batch 재정의
--    content_hash 계산 → ON CONFLICT(content_hash) DO NOTHING.
--    lu_personnel 훅(20260623000003) 그대로 보존.
-- ────────────────────────────────────────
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
        plant, year, month, working_hour, worker_key, company, remark,
        content_hash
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
        row_data->>'worker_key', row_data->>'company', row_data->>'remark',
        service_task_content_hash(row_data)
      )
      on conflict (content_hash) do nothing;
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

-- ────────────────────────────────────────
-- 8. upsert_part_usage_batch 재정의 (ON CONFLICT(content_hash) DO NOTHING)
-- ────────────────────────────────────────
create or replace function upsert_part_usage_batch(p_rows jsonb)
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
      insert into part_usage (
        order_no, part_no, part_name, part_spec, part_model,
        is_key_part, is_return, used_qty, unit, serial_number, rf_time_new,
        location_group, location_code, location_desc,
        damage_group, damage_code, damage_desc,
        activity_group, activity_code, activity_desc,
        material_group_new, material_group_new_name,
        material_group_old, material_group_old_name,
        changed_part_no, changed_part_name, changed_part_spec,
        changed_key, changed_return, changed_part_model,
        changed_qty, changed_unit, changed_serial, rf_time_old,
        part_path, usage_type, supply_type, supply_desc, as_bom_check,
        equip_no, equip_id, model_code, country_code, customer_line_code,
        business_type_code, platform_code, segment_code, wo,
        usage_date, approved_date, warranty_code, warranty_start, warranty_end,
        sales_mode_code, created_by, created_by_name,
        order_status_code, order_title, task_no, task_code, task_name,
        plant, remark,
        content_hash
      ) values (
        row_data->>'order_no', row_data->>'part_no', row_data->>'part_name',
        row_data->>'part_spec', row_data->>'part_model',
        (row_data->>'is_key_part')::boolean, (row_data->>'is_return')::boolean,
        nullif(row_data->>'used_qty','')::int, row_data->>'unit',
        row_data->>'serial_number', nullif(row_data->>'rf_time_new','')::numeric,
        row_data->>'location_group', row_data->>'location_code', row_data->>'location_desc',
        row_data->>'damage_group', row_data->>'damage_code', row_data->>'damage_desc',
        row_data->>'activity_group', row_data->>'activity_code', row_data->>'activity_desc',
        nullif(row_data->>'material_group_new',''), row_data->>'material_group_new_name',
        row_data->>'material_group_old', row_data->>'material_group_old_name',
        row_data->>'changed_part_no', row_data->>'changed_part_name', row_data->>'changed_part_spec',
        (row_data->>'changed_key')::boolean, (row_data->>'changed_return')::boolean,
        row_data->>'changed_part_model',
        nullif(row_data->>'changed_qty','')::int, row_data->>'changed_unit',
        row_data->>'changed_serial', nullif(row_data->>'rf_time_old','')::numeric,
        row_data->>'part_path', row_data->>'usage_type',
        row_data->>'supply_type', row_data->>'supply_desc', row_data->>'as_bom_check',
        row_data->>'equip_no', row_data->>'equip_id',
        row_data->>'model_code', row_data->>'country_code', row_data->>'customer_line_code',
        row_data->>'business_type_code', row_data->>'platform_code',
        row_data->>'segment_code', row_data->>'wo',
        nullif(row_data->>'usage_date','')::date, nullif(row_data->>'approved_date','')::date,
        row_data->>'warranty_code',
        nullif(row_data->>'warranty_start','')::date, nullif(row_data->>'warranty_end','')::date,
        row_data->>'sales_mode_code', row_data->>'created_by', row_data->>'created_by_name',
        row_data->>'order_status_code', row_data->>'order_title',
        row_data->>'task_no', row_data->>'task_code', row_data->>'task_name',
        row_data->>'plant', row_data->>'remark',
        part_usage_content_hash(row_data)
      )
      on conflict (content_hash) do nothing;
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('row', row_idx, 'order_no', row_data->>'order_no', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$$ language plpgsql;
