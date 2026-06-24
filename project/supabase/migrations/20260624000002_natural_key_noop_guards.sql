-- ============================================================
-- Migration: 자연키 테이블 멱등 no-op 가드 + emm NULLS NOT DISTINCT
-- ============================================================
-- equipment / service_orders / equipment_monthly_metrics / sales_forecast_domestic 는
-- 자연키(order_no, equip_no 등)가 정상이라 중복은 없다. 다만 재임포트 시 값이 같아도
-- DO UPDATE 가 실행돼 행이 매번 쓰여진다(updated_at 갱신). "변경분만 push" 멱등성을 위해
-- DO UPDATE 에 `WHERE 대상 IS DISTINCT FROM excluded` 가드를 추가해 동일 행은 건너뛴다.
-- equipment_monthly_metrics 는 키의 sap_equip_no 가 nullable 이므로 인덱스를
-- NULLS NOT DISTINCT 로 재생성해 미래의 NULL 중복도 예방한다.

-- ────────────────────────────────────────
-- equipment
-- ────────────────────────────────────────
create or replace function upsert_equipment_batch(p_rows jsonb)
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
      insert into equipment (
        equip_no, sap_equip_no, upper_equip_no, fsc, as_bom, manu_serial, wo, equip_id,
        plant, work_center_code, country_code, customer_code, customer_line_code,
        business_type_code, platform_code, segment_code, model_code,
        shipping_date, fab_in_date, sign_off_date, warranty_start, warranty_end, created_on,
        wo_type_code, wo_type_name, sales_mode_code, wo_category_code, wo_category_name,
        lp_load_port, efem_robot, tm_robot, ctc_sw_code, ctc_sw, efem_sw_code, efem_sw,
        remark1, remark2, remark3, maint_yn, current_customer, current_customer_name,
        stand_alone, status
      ) values (
        row_data->>'equip_no', row_data->>'sap_equip_no', row_data->>'upper_equip_no',
        row_data->>'fsc', (row_data->>'as_bom')::boolean, row_data->>'manu_serial',
        row_data->>'wo', row_data->>'equip_id',
        row_data->>'plant', nullif(row_data->>'work_center_code',''),
        nullif(row_data->>'country_code',''), nullif(row_data->>'customer_code',''),
        nullif(row_data->>'customer_line_code',''), nullif(row_data->>'business_type_code',''),
        nullif(row_data->>'platform_code',''), nullif(row_data->>'segment_code',''),
        nullif(row_data->>'model_code',''),
        nullif(row_data->>'shipping_date','')::date,
        nullif(row_data->>'fab_in_date','')::date,
        nullif(row_data->>'sign_off_date','')::date,
        nullif(row_data->>'warranty_start','')::date,
        nullif(row_data->>'warranty_end','')::date,
        nullif(row_data->>'created_on','')::date,
        row_data->>'wo_type_code', row_data->>'wo_type_name',
        nullif(row_data->>'sales_mode_code',''),
        row_data->>'wo_category_code', row_data->>'wo_category_name',
        row_data->>'lp_load_port', row_data->>'efem_robot', row_data->>'tm_robot',
        row_data->>'ctc_sw_code', row_data->>'ctc_sw', row_data->>'efem_sw_code', row_data->>'efem_sw',
        row_data->>'remark1', row_data->>'remark2', row_data->>'remark3',
        (row_data->>'maint_yn')::boolean, row_data->>'current_customer',
        row_data->>'current_customer_name', row_data->>'stand_alone',
        row_data->>'status'
      )
      on conflict (equip_no) do update set
        sap_equip_no = excluded.sap_equip_no,
        upper_equip_no = excluded.upper_equip_no,
        fsc = excluded.fsc,
        as_bom = excluded.as_bom,
        manu_serial = excluded.manu_serial,
        wo = excluded.wo,
        equip_id = excluded.equip_id,
        plant = excluded.plant,
        work_center_code = excluded.work_center_code,
        country_code = excluded.country_code,
        customer_code = excluded.customer_code,
        customer_line_code = excluded.customer_line_code,
        business_type_code = excluded.business_type_code,
        platform_code = excluded.platform_code,
        segment_code = excluded.segment_code,
        model_code = excluded.model_code,
        shipping_date = excluded.shipping_date,
        fab_in_date = excluded.fab_in_date,
        sign_off_date = excluded.sign_off_date,
        warranty_start = excluded.warranty_start,
        warranty_end = excluded.warranty_end,
        created_on = excluded.created_on,
        wo_type_code = excluded.wo_type_code,
        wo_type_name = excluded.wo_type_name,
        sales_mode_code = excluded.sales_mode_code,
        wo_category_code = excluded.wo_category_code,
        wo_category_name = excluded.wo_category_name,
        lp_load_port = excluded.lp_load_port,
        efem_robot = excluded.efem_robot,
        tm_robot = excluded.tm_robot,
        ctc_sw_code = excluded.ctc_sw_code,
        ctc_sw = excluded.ctc_sw,
        efem_sw_code = excluded.efem_sw_code,
        efem_sw = excluded.efem_sw,
        remark1 = excluded.remark1,
        remark2 = excluded.remark2,
        remark3 = excluded.remark3,
        maint_yn = excluded.maint_yn,
        current_customer = excluded.current_customer,
        current_customer_name = excluded.current_customer_name,
        stand_alone = excluded.stand_alone,
        status = excluded.status
      where row(
        equipment.sap_equip_no, equipment.upper_equip_no, equipment.fsc, equipment.as_bom,
        equipment.manu_serial, equipment.wo, equipment.equip_id, equipment.plant,
        equipment.work_center_code, equipment.country_code, equipment.customer_code,
        equipment.customer_line_code, equipment.business_type_code, equipment.platform_code,
        equipment.segment_code, equipment.model_code, equipment.shipping_date,
        equipment.fab_in_date, equipment.sign_off_date, equipment.warranty_start,
        equipment.warranty_end, equipment.created_on, equipment.wo_type_code,
        equipment.wo_type_name, equipment.sales_mode_code, equipment.wo_category_code,
        equipment.wo_category_name, equipment.lp_load_port, equipment.efem_robot,
        equipment.tm_robot, equipment.ctc_sw_code, equipment.ctc_sw, equipment.efem_sw_code,
        equipment.efem_sw, equipment.remark1, equipment.remark2, equipment.remark3,
        equipment.maint_yn, equipment.current_customer, equipment.current_customer_name,
        equipment.stand_alone, equipment.status
      ) is distinct from row(
        excluded.sap_equip_no, excluded.upper_equip_no, excluded.fsc, excluded.as_bom,
        excluded.manu_serial, excluded.wo, excluded.equip_id, excluded.plant,
        excluded.work_center_code, excluded.country_code, excluded.customer_code,
        excluded.customer_line_code, excluded.business_type_code, excluded.platform_code,
        excluded.segment_code, excluded.model_code, excluded.shipping_date,
        excluded.fab_in_date, excluded.sign_off_date, excluded.warranty_start,
        excluded.warranty_end, excluded.created_on, excluded.wo_type_code,
        excluded.wo_type_name, excluded.sales_mode_code, excluded.wo_category_code,
        excluded.wo_category_name, excluded.lp_load_port, excluded.efem_robot,
        excluded.tm_robot, excluded.ctc_sw_code, excluded.ctc_sw, excluded.efem_sw_code,
        excluded.efem_sw, excluded.remark1, excluded.remark2, excluded.remark3,
        excluded.maint_yn, excluded.current_customer, excluded.current_customer_name,
        excluded.stand_alone, excluded.status
      );
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('row', row_idx, 'equip_no', row_data->>'equip_no', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$$ language plpgsql;

-- ────────────────────────────────────────
-- service_orders
-- ────────────────────────────────────────
create or replace function upsert_service_orders_batch(p_rows jsonb)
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
        module, chamber, position, part_name, work_type,
        rework, rework_check, title_sort, title_true_false,
        year, month, billing, plant, status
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
        row_data->>'module', row_data->>'chamber', row_data->>'position',
        row_data->>'part_name', row_data->>'work_type',
        (row_data->>'rework')::boolean, row_data->>'rework_check',
        row_data->>'title_sort', (row_data->>'title_true_false')::boolean,
        nullif(row_data->>'year','')::int, row_data->>'month',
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
        module = excluded.module,
        chamber = excluded.chamber,
        position = excluded.position,
        part_name = excluded.part_name,
        work_type = excluded.work_type,
        rework = excluded.rework,
        rework_check = excluded.rework_check,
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
        service_orders.module, service_orders.chamber, service_orders.position,
        service_orders.part_name, service_orders.work_type, service_orders.rework,
        service_orders.rework_check, service_orders.work_start_date, service_orders.work_end_date,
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
        excluded.module, excluded.chamber, excluded.position,
        excluded.part_name, excluded.work_type, excluded.rework,
        excluded.rework_check, excluded.work_start_date, excluded.work_end_date,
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
$$ language plpgsql;

-- ────────────────────────────────────────
-- equipment_monthly_metrics — 인덱스 NULLS NOT DISTINCT + no-op 가드
-- ────────────────────────────────────────
alter table equipment_monthly_metrics
  drop constraint if exists equipment_monthly_metrics_sap_equip_no_year_month_division_key;

create unique index if not exists equipment_monthly_metrics_natkey
  on equipment_monthly_metrics(sap_equip_no, year_month, division) nulls not distinct;

create or replace function upsert_equipment_monthly_metrics_batch(p_rows jsonb)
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
      insert into equipment_monthly_metrics (
        equip_no, sap_equip_no, wo, equip_id,
        country_code, customer_code, customer_line_code,
        model_code, platform_code, segment_code, business_type_code, sales_mode_code,
        year_month, division, value,
        equip_status_code, equip_status_name, plant, work_center_code
      ) values (
        row_data->>'equip_no', row_data->>'sap_equip_no', row_data->>'wo', row_data->>'equip_id',
        row_data->>'country_code', row_data->>'customer_code', row_data->>'customer_line_code',
        row_data->>'model_code', row_data->>'platform_code', row_data->>'segment_code',
        row_data->>'business_type_code', row_data->>'sales_mode_code',
        row_data->>'year_month', row_data->>'division',
        nullif(row_data->>'value','')::numeric,
        row_data->>'equip_status_code', row_data->>'equip_status_name',
        row_data->>'plant', row_data->>'work_center_code'
      )
      on conflict (sap_equip_no, year_month, division) do update set
        value = excluded.value,
        equip_status_code = excluded.equip_status_code,
        equip_status_name = excluded.equip_status_name
      where row(
        equipment_monthly_metrics.value, equipment_monthly_metrics.equip_status_code,
        equipment_monthly_metrics.equip_status_name
      ) is distinct from row(
        excluded.value, excluded.equip_status_code, excluded.equip_status_name
      );
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('row', row_idx, 'sap_equip_no', row_data->>'sap_equip_no', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$$ language plpgsql;

-- ────────────────────────────────────────
-- sales_forecast_domestic — no-op 가드
-- ────────────────────────────────────────
create or replace function upsert_sales_forecast_domestic_batch(p_rows jsonb)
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
      insert into sales_forecast_domestic (
        sales_org_code, sales_org_name, distribution_channel,
        plant_code, plant_name, production_lot,
        end_customer_code, end_customer_name,
        customer_code, customer_name,
        customer_line_code, customer_line_name,
        model_code, model_name,
        wo, wo_name, plan_version,
        country_code, business_type_code, business_type_name,
        production_end_date, planned_qty, unit, part_delivery_date
      ) values (
        row_data->>'sales_org_code', row_data->>'sales_org_name',
        row_data->>'distribution_channel',
        row_data->>'plant_code', row_data->>'plant_name',
        coalesce(nullif(row_data->>'production_lot',''), ''),
        row_data->>'end_customer_code', row_data->>'end_customer_name',
        row_data->>'customer_code', row_data->>'customer_name',
        row_data->>'customer_line_code', row_data->>'customer_line_name',
        row_data->>'model_code', row_data->>'model_name',
        coalesce(nullif(row_data->>'wo',''), ''),
        row_data->>'wo_name',
        coalesce(nullif(row_data->>'plan_version',''), ''),
        nullif(row_data->>'country_code',''),
        row_data->>'business_type_code', row_data->>'business_type_name',
        nullif(row_data->>'production_end_date','')::date,
        nullif(row_data->>'planned_qty','')::int,
        row_data->>'unit',
        nullif(row_data->>'part_delivery_date','')::date
      )
      on conflict (wo, production_lot, plan_version) do update set
        sales_org_code = excluded.sales_org_code,
        sales_org_name = excluded.sales_org_name,
        plant_code = excluded.plant_code,
        plant_name = excluded.plant_name,
        end_customer_code = excluded.end_customer_code,
        end_customer_name = excluded.end_customer_name,
        customer_code = excluded.customer_code,
        customer_name = excluded.customer_name,
        customer_line_code = excluded.customer_line_code,
        customer_line_name = excluded.customer_line_name,
        model_code = excluded.model_code,
        model_name = excluded.model_name,
        wo_name = excluded.wo_name,
        country_code = excluded.country_code,
        business_type_code = excluded.business_type_code,
        business_type_name = excluded.business_type_name,
        production_end_date = excluded.production_end_date,
        planned_qty = excluded.planned_qty,
        unit = excluded.unit,
        part_delivery_date = excluded.part_delivery_date
      where row(
        sales_forecast_domestic.sales_org_code, sales_forecast_domestic.sales_org_name,
        sales_forecast_domestic.plant_code, sales_forecast_domestic.plant_name,
        sales_forecast_domestic.end_customer_code, sales_forecast_domestic.end_customer_name,
        sales_forecast_domestic.customer_code, sales_forecast_domestic.customer_name,
        sales_forecast_domestic.customer_line_code, sales_forecast_domestic.customer_line_name,
        sales_forecast_domestic.model_code, sales_forecast_domestic.model_name,
        sales_forecast_domestic.wo_name, sales_forecast_domestic.country_code,
        sales_forecast_domestic.business_type_code, sales_forecast_domestic.business_type_name,
        sales_forecast_domestic.production_end_date, sales_forecast_domestic.planned_qty,
        sales_forecast_domestic.unit, sales_forecast_domestic.part_delivery_date
      ) is distinct from row(
        excluded.sales_org_code, excluded.sales_org_name,
        excluded.plant_code, excluded.plant_name,
        excluded.end_customer_code, excluded.end_customer_name,
        excluded.customer_code, excluded.customer_name,
        excluded.customer_line_code, excluded.customer_line_name,
        excluded.model_code, excluded.model_name,
        excluded.wo_name, excluded.country_code,
        excluded.business_type_code, excluded.business_type_name,
        excluded.production_end_date, excluded.planned_qty,
        excluded.unit, excluded.part_delivery_date
      );
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('row', row_idx, 'wo', row_data->>'wo', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$$ language plpgsql;
