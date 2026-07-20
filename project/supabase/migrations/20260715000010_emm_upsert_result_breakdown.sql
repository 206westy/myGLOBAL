-- ============================================================
-- Migration: upsert_equipment_monthly_metrics_batch — 실제 반영 건수 분리 반환
--
-- 문제: 기존 RPC 는 성공/실패만 세서 success_count 가 "보낸 행 수"였다.
-- 이 함수엔 no-op guard(`where row(...) is distinct from row(...)`)가 있어
-- 값이 그대로면 UPDATE 를 스킵하는데도 success_count 는 그대로 올라갔다.
-- 그래서 임포트 화면이 "603,600건 성공"이라 표시해도 실제 변경은 0건일 수
-- 있었고, 사용자가 결과를 신뢰할 수 없었다.
--
-- 해결: ON CONFLICT 의 `returning (xmax = 0)` 로 INSERT/UPDATE 를 구분한다.
--   - RETURNING 이 행을 주고 xmax = 0  → 신규 INSERT
--   - RETURNING 이 행을 주고 xmax <> 0 → 실제 UPDATE (값이 바뀜)
--   - RETURNING 이 행을 안 줌          → no-op guard 가 걸러낸 SKIP (변경 없음)
--
-- 반환 jsonb 에 inserted_count / updated_count / skipped_count 추가.
-- success_count 는 하위호환을 위해 유지(= inserted + updated + skipped).
-- 에러에 sqlstate 도 담아 원인 파악을 돕는다.
--
-- 나머지 T-code 의 upsert RPC 도 같은 패턴으로 확장 예정(후속).
-- ============================================================

create or replace function public.upsert_equipment_monthly_metrics_batch(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'raw', 'lookup'
as $function$
declare
  row_data jsonb;
  success_count  int := 0;
  inserted_count int := 0;
  updated_count  int := 0;
  skipped_count  int := 0;
  error_count    int := 0;
  errors jsonb := '[]'::jsonb;
  row_idx int := 0;
  v_inserted boolean;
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
      )
      returning (xmax = 0) into v_inserted;

      if found then
        if v_inserted then
          inserted_count := inserted_count + 1;
        else
          updated_count := updated_count + 1;
        end if;
      else
        -- 충돌했지만 no-op guard 가 막음 = 값이 이미 동일
        skipped_count := skipped_count + 1;
      end if;

      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object(
        'row', row_idx,
        'sap_equip_no', row_data->>'sap_equip_no',
        'error', sqlerrm,
        'sqlstate', sqlstate
      );
    end;
  end loop;

  return jsonb_build_object(
    'success_count',  success_count,
    'inserted_count', inserted_count,
    'updated_count',  updated_count,
    'skipped_count',  skipped_count,
    'error_count',    error_count,
    'errors',         errors
  );
end;
$function$;

select 'emm_upsert_result_breakdown migration applied' as result;
