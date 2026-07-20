-- ============================================================
-- Migration: personnel_branches (다대다 조인 테이블)
-- personnel 한 명이 여러 브랜치에 속할 수 있도록 정규화.
-- 기존 personnel.branch (단일 텍스트) 데이터는 이 테이블로 이관 후 컬럼 drop.
-- divisions ↔ personnel_divisions 와 동일 패턴.
-- ============================================================

create table if not exists personnel_branches (
  personnel_id  bigint not null references personnel(id) on delete cascade,
  branch_office text   not null,
  primary key (personnel_id, branch_office)
);

create index if not exists idx_personnel_branches_office
  on personnel_branches(branch_office);

-- 기존 단일 값을 조인 테이블로 이관
insert into personnel_branches (personnel_id, branch_office)
select id, branch
from personnel
where branch is not null and branch <> ''
on conflict do nothing;

-- 기존 컬럼 drop
alter table personnel drop column if exists branch;
