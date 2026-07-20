-- ============================================================
-- VOC 미팅 등록 폼용 equipment 기반 cascade 조회 RPC
-- 국가 → Business Type → 고객사 → Customer Line 종속 필터
-- ============================================================

-- 1. 국가 목록 (equipment 테이블에 실제 데이터가 있는 국가만)
create or replace function get_voc_countries()
returns table(code text, name_ko text)
language sql stable
as $$
  select distinct l.code, l.name_ko
  from lu_countries l
  join equipment e on e.country_code = l.code
  where l.code is not null
  order by l.name_ko;
$$;

-- 2. 선택한 국가에 속한 Business Type 목록
create or replace function get_voc_business_types(p_country_code text)
returns table(code text, name text)
language sql stable
as $$
  select distinct l.code, l.name
  from lu_business_types l
  join equipment e on e.business_type_code = l.code
  where e.country_code = p_country_code
    and l.code is not null
  order by l.name;
$$;

-- 3. 선택한 국가 + Business Type에 속한 고객사 목록
create or replace function get_voc_customers(p_country_code text, p_business_type_code text)
returns table(code text, name text, country_code text)
language sql stable
as $$
  select distinct l.code, l.name, l.country_code
  from lu_customers l
  join equipment e on e.customer_code = l.code
  where e.country_code = p_country_code
    and e.business_type_code = p_business_type_code
    and l.code is not null
  order by l.name;
$$;

-- 4. 선택한 국가 + Business Type + 고객사에 속한 Customer Line 목록
create or replace function get_voc_customer_lines(
  p_country_code text,
  p_business_type_code text,
  p_customer_code text
)
returns table(code text, name text, customer_code text)
language sql stable
as $$
  select distinct l.code, l.name, l.customer_code
  from lu_customer_lines l
  join equipment e on e.customer_line_code = l.code
  where e.country_code = p_country_code
    and e.business_type_code = p_business_type_code
    and e.customer_code = p_customer_code
    and l.code is not null
  order by l.name;
$$;
