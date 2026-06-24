-- ============================================================
-- Migration: business_trips
-- Workspace > Business Trips 입력 모달의 저장 대상.
-- personnel(id) 와 FK 연결 — 인원 삭제 시 출장 기록도 함께 삭제.
-- ============================================================

create table if not exists business_trips (
  id                    uuid primary key default gen_random_uuid(),
  personnel_id          bigint not null references personnel(id) on delete cascade,
  -- 저장 시점의 이름 (감사용/리포트 캐시). personnel 변경되어도 원본 보존.
  name_snapshot         text not null,
  -- 출발지 (다중 branch 가능 — personnel 이 여러 branch 에 소속될 수 있어서)
  source_country_code   text references lu_countries(code) on update cascade on delete set null,
  source_branch         text[] not null default '{}',
  -- 도착지 (한 출장에 여러 target branch 방문 가능)
  target_country_code   text references lu_countries(code) on update cascade on delete set null,
  target_branch         text[] not null default '{}',
  -- 부가 정보
  company               text,
  level                 smallint check (level between 0 and 4),
  -- "group" 은 SQL 예약어라 group_code 로 명명
  group_code            text,
  model_name            text,
  gsr_no                text,
  remark                text,
  -- 기간
  start_date            date not null,
  end_date              date not null,
  constraint business_trips_date_range_check check (start_date <= end_date),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_business_trips_personnel    on business_trips(personnel_id);
create index if not exists idx_business_trips_start_date   on business_trips(start_date);
create index if not exists idx_business_trips_end_date     on business_trips(end_date);
create index if not exists idx_business_trips_target_country
  on business_trips(target_country_code);

create trigger trg_business_trips_updated
  before update on business_trips
  for each row execute function update_updated_at();
