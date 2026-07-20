-- ============================================================
-- Migration: PostgREST 노출 — raw, lookup 스키마
--
-- supabase-js 의 .schema('raw'|'lookup') 가 REST 로 동작하려면 PostgREST 의
-- 노출 스키마(db-schemas)에 raw, lookup 이 포함돼야 한다. self-hosted 는
-- authenticator 역할의 in-db 설정(pgrst.db_schemas)으로 지정 후 reload 한다.
--
-- 적용 후 NOTIFY 2종:
--   reload config → 노출 스키마 목록 갱신 (이게 없으면 PGRST106 "Invalid schema")
--   reload schema → 테이블/컬럼 캐시 갱신     (이게 없으면 PGRST205 "schema cache")
--
-- ※ 만약 rest 컨테이너가 PGRST_DB_SCHEMAS env 를 하드 지정하면 env 가 우선이므로,
--   그 경우엔 env 를 public,graphql_public,raw,lookup 으로 바꾸고 rest 재시작.
-- ============================================================

alter role authenticator set pgrst.db_schemas = 'public, graphql_public, raw, lookup';

notify pgrst, 'reload config';
notify pgrst, 'reload schema';

-- 검증: 현재 authenticator 의 db_schemas
select rolname, rolconfig
from pg_roles
where rolname = 'authenticator';
