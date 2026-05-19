-- ============================================================
-- Phase 1: branch_id FK 도입 (screening_results, cip_items)
-- ============================================================
-- 목적:
--   branches 테이블과의 매핑을 text key (customer_line_code) 기반에서
--   UUID FK (branch_id) 기반으로 점진 전환.
--
--   이번 Phase 는 컬럼 추가 + 백필 + 자동 채움 트리거만.
--   기존 customer_line_code 매핑은 그대로 유지 (안전, 비파괴).
--
-- 후속:
--   Phase 2 — 뷰/MV/쿼리의 JOIN 을 branch_id 기반으로 교체
--   Phase 3 — branches.customer_line_code 컬럼 drop
-- ============================================================


-- ────────────────────────────────────────
-- 1. 자동 매핑 트리거 함수
--    customer_line_code 만 알아도 branch_id 가 자동 채워지도록.
--    SAP 임포트 / API 인서트 모두 호환.
-- ────────────────────────────────────────
create or replace function set_branch_id_from_customer_line_code()
returns trigger as $$
begin
  if new.customer_line_code is not null and new.branch_id is null then
    new.branch_id := (
      select id from branches
      where customer_line_code = new.customer_line_code
      limit 1
    );
  end if;
  return new;
end;
$$ language plpgsql;


-- ────────────────────────────────────────
-- 2. screening_results
-- ────────────────────────────────────────
alter table screening_results
  add column if not exists branch_id uuid
  references branches(id) on delete set null;

-- 백필 (기존 행)
update screening_results sr
set    branch_id = b.id
from   branches b
where  b.customer_line_code = sr.customer_line_code
  and  sr.branch_id is null;

-- JOIN 성능용 인덱스
create index if not exists idx_screening_results_branch_id
  on screening_results(branch_id);

-- 자동 채움 트리거
drop trigger if exists trg_screening_results_set_branch_id on screening_results;
create trigger trg_screening_results_set_branch_id
  before insert or update of customer_line_code, branch_id on screening_results
  for each row execute function set_branch_id_from_customer_line_code();


-- ────────────────────────────────────────
-- 3. cip_items
-- ────────────────────────────────────────
alter table cip_items
  add column if not exists branch_id uuid
  references branches(id) on delete set null;

update cip_items ci
set    branch_id = b.id
from   branches b
where  b.customer_line_code = ci.customer_line_code
  and  ci.branch_id is null;

create index if not exists idx_cip_items_branch_id
  on cip_items(branch_id);

drop trigger if exists trg_cip_items_set_branch_id on cip_items;
create trigger trg_cip_items_set_branch_id
  before insert or update of customer_line_code, branch_id on cip_items
  for each row execute function set_branch_id_from_customer_line_code();


-- ────────────────────────────────────────
-- 검증 (선택) — 적용 후 수동 확인용
-- ────────────────────────────────────────
-- select count(*) total,
--        count(branch_id) mapped,
--        count(*) filter (where customer_line_code is not null and branch_id is null) unmapped
-- from screening_results;
-- select count(*) total,
--        count(branch_id) mapped,
--        count(*) filter (where customer_line_code is not null and branch_id is null) unmapped
-- from cip_items;
