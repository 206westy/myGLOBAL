-- ============================================================
-- Migration: personnel_divisions (인원 ↔ 사업유형 N:M 조인)
--
-- 도메인: 한 인원이 복수의 Division(사업유형) 에 속할 수 있도록 정규화.
-- 기존 personnel.division (text 단일값) 은 이 테이블로 대체되고 제거된다.
--
-- 1) 조인 테이블 생성 + FK + 인덱스
-- 2) 기존 personnel.division 값 중 lu_business_types.code 와 매칭되는 행만 백필
--    (오타/자유텍스트 값은 의미 없으므로 무시)
-- 3) personnel.division 컬럼 DROP — 단일 값 의미가 사라지므로 폐기
-- ============================================================

-- 1. 조인 테이블
create table if not exists personnel_divisions (
  personnel_id   bigint not null
    references personnel(id)
    on delete cascade,
  division_code  text not null
    references lu_business_types(code)
    on delete restrict
    on update cascade,
  created_at     timestamptz default now(),
  primary key (personnel_id, division_code)
);

-- 역방향 조회용 인덱스 (특정 division 의 인원 목록)
create index if not exists idx_personnel_divisions_division_code
  on personnel_divisions(division_code);

-- 2. 기존 personnel.division 값 백필
--    lu_business_types.code 와 매칭되는 값만 (정합성 보장).
--    동일 (personnel_id, division_code) 중복 방지: on conflict do nothing.
insert into personnel_divisions (personnel_id, division_code)
select p.id, p.division
  from personnel p
 where p.division is not null
   and exists (select 1 from lu_business_types b where b.code = p.division)
on conflict (personnel_id, division_code) do nothing;

-- 3. personnel.division 컬럼 제거
alter table personnel drop column if exists division;
