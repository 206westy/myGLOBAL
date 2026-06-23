-- ============================================================
-- Global Holidays Migration
-- 사내망(외부 호출 불가) 환경에서 글로벌 공휴일 관리:
--   - 베이스라인: 클라이언트가 date-holidays 라이브러리에서 계산
--   - 오버라이드: 본 테이블에서 add/remove/modify 로 보정 (임시공휴일 등)
-- ============================================================

-- 1. holiday_countries: 앱이 다루는 국가 목록 (lu_countries 의 부분집합)
create table if not exists holiday_countries (
  country_code  text primary key references lu_countries(code) on update cascade,
  display_name  text not null,
  enabled       boolean not null default true,
  note          text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_holiday_countries_enabled on holiday_countries(enabled);

create trigger trg_holiday_countries_updated
  before update on holiday_countries
  for each row execute function update_updated_at();

-- 2. holiday_overrides: 라이브러리 결과를 보정하는 수동 항목
create table if not exists holiday_overrides (
  id            uuid primary key default gen_random_uuid(),
  country_code  text not null references holiday_countries(country_code) on update cascade on delete cascade,
  region_code   text,                 -- 하위 지역(예: US-CA). null = 전국 공통
  date          date not null,
  name          text not null,
  type          text not null default 'public'
                  check (type in ('public','bank','observance','school','optional')),
  action        text not null
                  check (action in ('add','remove','modify')),
  -- add:    라이브러리에 없는 공휴일 추가 (임시공휴일/대체공휴일 등)
  -- remove: 라이브러리에는 있지만 실제 공휴일이 아님 (tombstone)
  -- modify: 라이브러리 항목의 name/type 만 수정
  reason        text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 한 (country, region, date) 조합당 하나의 오버라이드만 허용.
-- region_code 가 null 일 때도 유효하도록 coalesce 사용.
create unique index if not exists uniq_holiday_overrides_country_region_date
  on holiday_overrides (country_code, coalesce(region_code, ''), date);

create index if not exists idx_holiday_overrides_country_date on holiday_overrides(country_code, date);
create index if not exists idx_holiday_overrides_date         on holiday_overrides(date);

create trigger trg_holiday_overrides_updated
  before update on holiday_overrides
  for each row execute function update_updated_at();
