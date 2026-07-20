-- ============================================================
-- Migration: schema_split (2/2) — 함수 search_path + SECURITY DEFINER
--
-- raw/lookup 으로 테이블이 이동하면, 비한정 테이블명을 쓰는 plpgsql 함수는
-- search_path 로 이름을 해석한다. 모든 관련 함수에 raw·lookup 을 path 에 추가해
-- 본문 재작성 없이 동작하게 한다.
--
-- 쓰기 RPC(임포트)는 SECURITY DEFINER(owner=postgres)로 둬서, raw/lookup 이
-- 역할에게 읽기 전용이어도 임포트만은 쓰기·변경(ON CONFLICT DO UPDATE)할 수 있게 한다.
-- 읽기 전용 RPC(get_voc_*, refresh)는 invoker 유지(역할의 SELECT 권한으로 충분).
--
-- 함수 식별 인자(signature)는 pg_proc 기준. 본문은 건드리지 않는다.
-- ============================================================

-- ── 쓰기 RPC: search_path + SECURITY DEFINER ───────────────
-- D0 팩트 업서트 (raw)
alter function public.upsert_equipment_batch(jsonb)                 set search_path = public, raw, lookup;
alter function public.upsert_equipment_batch(jsonb)                 security definer;
alter function public.upsert_service_orders_batch(jsonb)            set search_path = public, raw, lookup;
alter function public.upsert_service_orders_batch(jsonb)            security definer;
alter function public.upsert_service_tasks_batch(jsonb)             set search_path = public, raw, lookup;
alter function public.upsert_service_tasks_batch(jsonb)             security definer;
alter function public.upsert_part_usage_batch(jsonb)               set search_path = public, raw, lookup;
alter function public.upsert_part_usage_batch(jsonb)               security definer;
alter function public.upsert_equipment_monthly_metrics_batch(jsonb) set search_path = public, raw, lookup;
alter function public.upsert_equipment_monthly_metrics_batch(jsonb) security definer;
alter function public.upsert_sales_forecast_domestic_batch(jsonb)  set search_path = public, raw, lookup;
alter function public.upsert_sales_forecast_domestic_batch(jsonb)  security definer;

-- 룩업 업서트 (lookup)
alter function public.upsert_lookup_batch(text, jsonb)             set search_path = public, raw, lookup;
alter function public.upsert_lookup_batch(text, jsonb)             security definer;
alter function public.upsert_lookup_with_group_batch(text, jsonb)  set search_path = public, raw, lookup;
alter function public.upsert_lookup_with_group_batch(text, jsonb)  security definer;
alter function public.upsert_lookup_models_batch(jsonb)            set search_path = public, raw, lookup;
alter function public.upsert_lookup_models_batch(jsonb)            security definer;
alter function public.upsert_lookup_countries_batch(jsonb)        set search_path = public, raw, lookup;
alter function public.upsert_lookup_countries_batch(jsonb)        security definer;
alter function public.upsert_lookup_customers_batch(jsonb)        set search_path = public, raw, lookup;
alter function public.upsert_lookup_customers_batch(jsonb)        security definer;
alter function public.upsert_lookup_customer_lines_batch(jsonb)   set search_path = public, raw, lookup;
alter function public.upsert_lookup_customer_lines_batch(jsonb)   security definer;
alter function public.upsert_lookup_work_centers_batch(jsonb)     set search_path = public, raw, lookup;
alter function public.upsert_lookup_work_centers_batch(jsonb)     security definer;

-- 초기화(raw TRUNCATE + import_logs) — DEFINER 로 raw 쓰기 가능해야 함
alter function public.reset_import_data()                          set search_path = public, raw, lookup;
alter function public.reset_import_data()                          security definer;

-- ── 읽기 RPC: search_path 만 (invoker 유지) ────────────────
alter function public.get_voc_countries()                                       set search_path = public, raw, lookup;
alter function public.get_voc_business_types(text)                              set search_path = public, raw, lookup;
alter function public.get_voc_customers(text, text)                             set search_path = public, raw, lookup;
alter function public.get_voc_customer_lines(text, text, text)                  set search_path = public, raw, lookup;
alter function public.get_voc_customer_lines(text)                              set search_path = public, raw, lookup;

-- MV refresh: 기본은 OID 의존이라 불필요하나, 재실행 안전을 위해 path 명시
alter function public.refresh_all_materialized_views()                          set search_path = public, raw, lookup;

-- ── 검증: 쓰기 RPC 가 DEFINER 인지 + path 가 잡혔는지 ──────
select p.proname, p.prosecdef as security_definer, p.proconfig
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'upsert_equipment_batch','upsert_service_orders_batch','upsert_service_tasks_batch',
    'upsert_part_usage_batch','upsert_equipment_monthly_metrics_batch','upsert_sales_forecast_domestic_batch',
    'upsert_lookup_batch','upsert_lookup_with_group_batch','upsert_lookup_models_batch',
    'upsert_lookup_countries_batch','upsert_lookup_customers_batch','upsert_lookup_customer_lines_batch',
    'upsert_lookup_work_centers_batch','reset_import_data',
    'get_voc_countries','get_voc_business_types','get_voc_customers','get_voc_customer_lines',
    'refresh_all_materialized_views'
  )
order by p.proname;
