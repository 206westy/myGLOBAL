-- ============================================================
-- Migration: branches.country_code → lu_countries(code) FK 추가
--
-- 도메인 의도:
--   lu_countries 는 SAP 임포트로 채워지는 권위 소스 (국가 코드 마스터).
--   branches.country_code 는 그 코드 체계와 동일해야 함 (admin 입력 규칙).
--   "한 국가에 딸린 브랜치들" 이라는 관계형을 DB 차원에서 강제한다.
--
-- 1) 사전 정리: lu_countries 에 없는 country_code 를 NULL 로 변환 (안전장치).
--    사용자 운영 규칙상 동일 코드를 쓰지만, 과거 오타/대소문자 차이가 있을 수 있음.
-- 2) FK 추가 — ON DELETE SET NULL / ON UPDATE CASCADE.
--    인덱스 idx_branch_country 는 이미 존재 (20260420000001).
-- ============================================================

-- 1. 사전 정리 — 고아 country_code 를 NULL 로
update branches b
   set country_code = null
 where country_code is not null
   and not exists (
     select 1 from lu_countries c where c.code = b.country_code
   );

-- 2. FK 제약 추가 (중복 추가 방지: 동일 이름 제약이 이미 있으면 스킵)
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'branches_country_code_fkey'
       and conrelid = 'branches'::regclass
  ) then
    alter table branches
      add constraint branches_country_code_fkey
      foreign key (country_code)
      references lu_countries(code)
      on delete set null
      on update cascade;
  end if;
end$$;
