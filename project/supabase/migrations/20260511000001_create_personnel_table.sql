-- ============================================================
-- Migration: Personnel (인사 마스터)
-- ============================================================
-- 사용자가 입력하는 인원 데이터를 저장한다.
-- 4단계까지의 멀티모델 작업 가능 레벨 시작일을 함께 추적한다.
--
-- FK 미연결 (country_code, branch, company_code, *_multi_model):
--   향후 단계에서 lu_countries / branches / lu_models / lu_companies(신규)
--   참조로 변경 예정. 현 시점은 자유 입력 가능한 text.

create table personnel (
  id                          bigint generated always as identity primary key,

  -- 회사 / 소속
  company_code                text,
  company                     text,

  -- 인원 식별
  worker_id                   text not null unique,
  name                        text not null,
  engineer_level              smallint,

  -- 재직 기간
  hire_date                   date,
  quit_date                   date,

  -- 지역 / 조직
  country_code                text,
  subsidiary                  text,
  branch                      text,
  job                         text,

  -- 멀티모델 1
  first_multi_model           text,
  first_multi_level_start     date,

  -- 멀티모델 2
  second_multi_model          text,
  second_multi_level_start    date,

  -- 멀티모델 3
  third_multi_model           text,
  third_multi_level_start     date,

  -- 멀티모델 4
  fourth_multi_model          text,
  fourth_multi_level_start    date,

  -- 타임스탬프
  created_at                  timestamptz default now(),
  updated_at                  timestamptz default now()
);

-- updated_at 자동 갱신 트리거
create trigger trg_personnel_updated
  before update on personnel
  for each row execute function update_updated_at();
