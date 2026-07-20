-- ============================================================
-- Migration: schema_split (1/2) — 스키마 생성 + 테이블 이동 + 권한
--
-- 계층을 물리 스키마로 분리한다.
--   raw    ← D0 임포트 팩트 6개
--   lookup ← D1 룩업 lu_* 24개
--   public ← D2 커스텀 + MV + 시스템 (그대로 유지)
--
-- 규칙(불변식): "임포트로는 쓰기·변경 가능 / 클라이언트는 읽기 전용".
--   → raw·lookup 에는 어떤 역할에도 INSERT/UPDATE/DELETE 를 주지 않는다.
--     쓰기·변경은 오직 SECURITY DEFINER 임포트 RPC(owner=postgres)로만(2/2 에서 설정).
--     anon·authenticated·service_role 은 SELECT 만.
--
-- 주의: ALTER TABLE ... SET SCHEMA 는 인덱스·제약·트리거·시퀀스·RLS·기존 GRANT·
--       교차 FK 를 모두 보존한다. public 의 MV(mv_*)도 OID 의존성으로 유효 유지.
--       (이동 후에도 D2→lookup, MV→raw FK/의존성은 자동으로 따라간다.)
-- ============================================================

create schema if not exists raw;
create schema if not exists lookup;

grant usage on schema raw    to anon, authenticated, service_role;
grant usage on schema lookup to anon, authenticated, service_role;

-- ── D0 팩트 6개 → raw ──────────────────────────────────────
alter table if exists public.equipment                 set schema raw;
alter table if exists public.service_orders            set schema raw;
alter table if exists public.service_tasks             set schema raw;
alter table if exists public.part_usage                set schema raw;
alter table if exists public.equipment_monthly_metrics set schema raw;
alter table if exists public.sales_forecast_domestic   set schema raw;

-- ── D1 룩업 lu_* 24개 → lookup ─────────────────────────────
alter table if exists public.lu_act_types       set schema lookup;
alter table if exists public.lu_activity_codes  set schema lookup;
alter table if exists public.lu_business_types  set schema lookup;
alter table if exists public.lu_cause_codes     set schema lookup;
alter table if exists public.lu_cost_types      set schema lookup;
alter table if exists public.lu_countries       set schema lookup;
alter table if exists public.lu_customer_lines  set schema lookup;
alter table if exists public.lu_customers       set schema lookup;
alter table if exists public.lu_damage_codes    set schema lookup;
alter table if exists public.lu_defect_codes    set schema lookup;
alter table if exists public.lu_material_groups set schema lookup;
alter table if exists public.lu_models          set schema lookup;
alter table if exists public.lu_order_types     set schema lookup;
alter table if exists public.lu_part_groups     set schema lookup;
alter table if exists public.lu_personnel       set schema lookup;
alter table if exists public.lu_platforms       set schema lookup;
alter table if exists public.lu_priorities      set schema lookup;
alter table if exists public.lu_rision          set schema lookup;
alter table if exists public.lu_sales_modes     set schema lookup;
alter table if exists public.lu_segments        set schema lookup;
alter table if exists public.lu_task_codes      set schema lookup;
alter table if exists public.lu_warranty_codes  set schema lookup;
alter table if exists public.lu_wo_types        set schema lookup;
alter table if exists public.lu_work_centers    set schema lookup;

-- ── 권한: 클라이언트/서버 역할은 읽기 전용 ─────────────────
-- 이동 시 기존(public 기본) GRANT 가 테이블에 붙어 따라오므로, 쓰기 권한을
-- 명시적으로 회수하고 SELECT 만 남긴다.
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema raw    from anon, authenticated, service_role;
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema lookup from anon, authenticated, service_role;

grant select on all tables in schema raw    to anon, authenticated, service_role;
grant select on all tables in schema lookup to anon, authenticated, service_role;

-- 앞으로 raw/lookup 에 생기는 테이블도 기본 읽기 전용(쓰기 미부여).
alter default privileges in schema raw
  grant select on tables to anon, authenticated, service_role;
alter default privileges in schema lookup
  grant select on tables to anon, authenticated, service_role;

-- ⚠️ 운영(동료) 적용 필요: PostgREST 노출 스키마에 raw,lookup 추가 후 rest 재시작.
--    self-hosted: rest 컨테이너 env PGRST_DB_SCHEMAS=public,storage,graphql_public,raw,lookup
--    (또는 Studio → Project Settings → API → Exposed schemas). 이게 없으면 supabase-js
--    의 .schema('raw'|'lookup') 호출이 404 가 된다.

-- ── 검증 ───────────────────────────────────────────────────
select n.nspname as schema, count(*) as tables
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname in ('raw','lookup')
group by n.nspname order by n.nspname;
