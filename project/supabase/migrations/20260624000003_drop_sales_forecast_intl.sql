-- ============================================================
-- Migration: sales_forecast_intl (ZSDR0030D 해외FCST) 폐기
-- ============================================================
-- 미사용 테이블. 임포트 탭(ZSDR0030D)도 함께 제거(코드 변경은 별도).
-- 앱 코드에서 sales_forecast_intl 참조 없음 확인 후 drop.

drop function if exists upsert_sales_forecast_intl_batch(jsonb);
drop table if exists sales_forecast_intl;
