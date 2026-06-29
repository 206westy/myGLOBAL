-- ============================================================
-- Migration: reset_import_data
-- D0(Raw 임포트 팩트)만 초기화하는 RPC.
--
-- 목적: 임포트 기능을 반복 테스트/최적화할 때 "임포트로 들어간 데이터만"
--       깨끗이 비우고 다시 임포트하기 위함.
--
-- 범위(중요):
--   * 비움  → D0 팩트 6개 + import_logs (전부 임포트가 채우는 데이터)
--   * 보존  → D1 룩업(lu_*) 전부, D2 커스텀 테이블(personnel/branches/voc/
--             model_series/company_normalizations/ccb 등) 전부.
--
-- lu_* 룩업을 일부러 건드리지 않는 이유:
--   1) lu_* 는 D0 가 비어도 그대로 존재해야 한다(차원 보존).
--   2) lu_* 는 D2 커스텀 테이블이 FK 로 참조한다
--      (personnel_divisions=RESTRICT, branches/voc=SET NULL) → 삭제 시 막히거나
--      커스텀 데이터가 손상된다.
--   3) lu_* 는 다음 임포트 때 upsert RPC 가 ON CONFLICT(code) DO UPDATE 로
--      바뀐 명칭만 자동 갱신한다(멱등). 따라서 비울 필요가 없다.
--
-- 불변식: lu_* 는 "임포트 시에만 쓰기, 그 외 전부 읽기 전용". 이 reset 도 그
--        원칙을 지켜 lu_* 를 절대 쓰지 않는다.
-- ============================================================

create or replace function reset_import_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cleared jsonb;
begin
  -- TRUNCATE 전에 현재 행 수를 캡처해 요약으로 반환.
  select jsonb_build_object(
    'equipment',                 (select count(*) from equipment),
    'service_orders',            (select count(*) from service_orders),
    'service_tasks',             (select count(*) from service_tasks),
    'part_usage',                (select count(*) from part_usage),
    'equipment_monthly_metrics', (select count(*) from equipment_monthly_metrics),
    'sales_forecast_domestic',   (select count(*) from sales_forecast_domestic),
    'import_logs',               (select count(*) from import_logs)
  ) into v_cleared;

  -- D0 팩트 + import_logs 만 비운다. 코어 팩트로 들어오는 FK 가 없어
  -- (전부 논리적 링크) CASCADE 불필요. lu_*/D2 는 대상 아님.
  truncate table
    equipment,
    service_orders,
    service_tasks,
    part_usage,
    equipment_monthly_metrics,
    sales_forecast_domestic,
    import_logs;

  -- 팩트가 비었으니 MV 도 비워진 상태로 재생성.
  perform refresh_all_materialized_views();

  return jsonb_build_object('cleared', v_cleared);
end;
$$;

comment on function reset_import_data() is
  'D0 임포트 팩트 6개 + import_logs 만 TRUNCATE 하고 MV refresh. lu_* 룩업/D2 커스텀은 보존. 임포트 반복 테스트용.';
