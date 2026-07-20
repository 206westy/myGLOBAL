-- ============================================================
-- Migration: 쓰기/변경 RPC 를 클라이언트가 호출 못 하게 제한
--
-- 배경: raw/lookup 테이블은 read-only GRANT 로 직접 쓰기를 막았지만, 임포트
-- upsert RPC 들은 SECURITY DEFINER 라 anon/authenticated 가 REST 로 호출하면
-- 그 경로로 데이터를 주입/초기화할 수 있다(클라이언트 read-only 불변식 우회).
--
-- → 모든 쓰기/변경/초기화 RPC 의 EXECUTE 를 anon·authenticated 에서 회수하고
--   service_role(서버=임포트 경로)에만 부여한다. 앱의 임포트/초기화는
--   route handler(BFF)가 service_role 로 호출하므로 그대로 동작한다.
--   읽기 RPC(get_voc_*, search_ccb_by_embedding)는 건드리지 않는다.
-- ============================================================

do $$
declare
  fn text;
  write_rpcs text[] := array[
    'upsert_equipment_batch(jsonb)',
    'upsert_service_orders_batch(jsonb)',
    'upsert_service_tasks_batch(jsonb)',
    'upsert_part_usage_batch(jsonb)',
    'upsert_equipment_monthly_metrics_batch(jsonb)',
    'upsert_sales_forecast_domestic_batch(jsonb)',
    'upsert_lookup_batch(text, jsonb)',
    'upsert_lookup_with_group_batch(text, jsonb)',
    'upsert_lookup_models_batch(jsonb)',
    'upsert_lookup_countries_batch(jsonb)',
    'upsert_lookup_customers_batch(jsonb)',
    'upsert_lookup_customer_lines_batch(jsonb)',
    'upsert_lookup_work_centers_batch(jsonb)',
    'upsert_branches_batch(jsonb)',
    'upsert_ccb_documents_batch(jsonb)',
    'mark_ccb_embedding_dirty(uuid)',
    'refresh_all_materialized_views()',
    'reset_import_data()'
  ];
begin
  foreach fn in array write_rpcs loop
    execute format('revoke execute on function public.%s from anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
end $$;

-- 검증: 쓰기 RPC 에 anon EXECUTE 가 남아있나 (없어야 정상)
select p.proname,
       has_function_privilege('anon', p.oid, 'execute')         as anon_exec,
       has_function_privilege('service_role', p.oid, 'execute') as svc_exec
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('reset_import_data','upsert_equipment_batch','upsert_lookup_batch','refresh_all_materialized_views')
order by p.proname;
