-- ============================================================
-- Google Calendar Holiday Imports
-- 외부망 PC에서 Google Calendar API 로 받아 SQL 로 적재.
-- 수동 오버라이드(holiday_overrides) 와는 분리 보관:
--   manual override > google import > date-holidays library
-- ============================================================

create table if not exists holiday_google_imports (
  country_code  text not null references holiday_countries(country_code) on update cascade on delete cascade,
  date          date not null,
  name          text not null,
  type          text not null default 'public'
                  check (type in ('public','bank','observance','school','optional')),
  raw           jsonb,            -- 원본 Google 이벤트 (디버깅/추적)
  imported_at   timestamptz not null default now(),
  imported_by   text,             -- 임포트 출처 표기 (예: 'sync-script@host-A')
  primary key (country_code, date)
);

create index if not exists idx_holiday_google_imports_date on holiday_google_imports(date);
