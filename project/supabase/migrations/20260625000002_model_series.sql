-- ============================================================
-- Migration: model_series
-- lu_models 의 distinct(name) 에 대해 사용자가 입력하는 "시리즈" 값 매핑.
-- 예: 'FANTAS' → 'F100', 'SIRIUS' → 'S200'
-- PK 는 model_name (이름 1개당 시리즈 1개).
-- ============================================================

create table if not exists model_series (
  model_name  text primary key,
  series      text not null,
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_model_series_series on model_series(series);

create trigger trg_model_series_updated
  before update on model_series
  for each row execute function update_updated_at();
