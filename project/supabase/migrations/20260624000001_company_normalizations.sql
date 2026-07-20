-- ============================================================
-- Migration: company_normalizations
-- lu_personnel.company 원본 문자열을 사용자가 입력한 정규화 이름으로 매핑.
-- 예: '주식회사 에스에이엠' → 'SAM'
--     '피에스케이(주) PSK - 1000' → 'PSK'
-- /admin/company 페이지에서 관리.
-- ============================================================

create table if not exists company_normalizations (
  raw_name        text primary key,        -- lu_personnel.company 원본 문자열
  normalized_name text not null,           -- 사용자 정의 정규화 이름
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- 정규화 이름으로 역검색 시 활용
create index if not exists idx_company_normalizations_normalized
  on company_normalizations(normalized_name);

create trigger trg_company_normalizations_updated
  before update on company_normalizations
  for each row execute function update_updated_at();
