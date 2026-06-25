-- ============================================================
-- Migration: branches.rision 컬럼 추가
-- Branch(office) 와 별도로 사용자가 관리할 Rision 식별자 컬럼.
-- 초기값은 office 를 그대로 복사 (이후 사용자가 자유 편집).
-- ============================================================

alter table branches
  add column if not exists rision text;

-- 기존 행: office 값을 rision 으로 복사 (한 번만, 이미 채워진 행은 보존)
update branches
   set rision = office
 where rision is null
   and office is not null;
