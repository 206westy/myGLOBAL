-- ============================================================
-- Migration: lu_rision → public.region (개명 + 계층 재분류)
--
-- 배경: lu_rision 은 임포트 파생 룩업이 아니라 관리자 UI 로 수기 관리하는
-- 테이블이다(임포트 추출 대상 아님, 0행). 따라서 read-only 인 lookup 스키마가
-- 아니라 D2 커스텀(public)에 있어야 한다. 더불어 철자 rision → region(지역) 으로
-- 바로잡고 내부 컬럼도 전부 region 으로 통일한다.
--
-- 변경:
--   lookup.lu_rision → public.region
--     컬럼 rision→region, rision_name_eng→region_name_eng, rision_name_kr→region_name_kr
--   branches.rision → branches.region (연결된 자유텍스트 컬럼)
--   region 은 public 의 쓰기 가능(관리자 CRUD) 테이블로 권한 부여
--
-- lu_rision 은 정의 마이그레이션 없이 Studio 로 생성됐을 수 있어, 존재하면
-- 이동/개명하고 어느 경우든 public.region 을 보장한다(fresh db 재현성).
-- ============================================================

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'lookup' and table_name = 'lu_rision'
  ) then
    alter table lookup.lu_rision set schema public;
    alter table public.lu_rision rename to region;
    alter table public.region rename column rision          to region;
    alter table public.region rename column rision_name_eng to region_name_eng;
    alter table public.region rename column rision_name_kr  to region_name_kr;
    alter index if exists lu_rision_pkey rename to region_pkey;
  end if;

  -- 어느 경우든 region 테이블 보장 (fresh db 재현)
  create table if not exists public.region (
    region          text primary key,
    region_name_eng text not null,
    region_name_kr  text
  );

  -- branches.rision → branches.region
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'branches' and column_name = 'rision'
  ) then
    alter table public.branches rename column rision to region;
  end if;
end $$;

-- 권한: region 은 public D2 커스텀 — 읽기는 모든 역할, 쓰기는 service_role(서버 관리자 CRUD).
-- (lookup 에서 이동해 왔다면 write 가 revoke 된 상태이므로 명시적으로 부여)
grant select on public.region to anon, authenticated, service_role;
grant insert, update, delete on public.region to service_role;

-- PostgREST 스키마 캐시 갱신 (region 테이블 + branches.region 컬럼 인식)
notify pgrst, 'reload schema';

-- 검증
select table_schema, table_name, column_name
from information_schema.columns
where (table_schema = 'public' and table_name = 'region')
   or (table_schema = 'public' and table_name = 'branches' and column_name = 'region')
order by table_name, ordinal_position;
