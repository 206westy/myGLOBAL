-- ============================================================
-- lu_voc_cascade: VOC 필터 cascade 관계 lookup 테이블
-- raw.equipment 의존 제거 → lookup 스키마 단독으로 cascade 조회
-- ============================================================

-- 1. 테이블 생성
CREATE TABLE lookup.lu_voc_cascade (
  country_code        text NOT NULL,
  business_type_code  text NOT NULL,
  customer_code       text NOT NULL,
  CONSTRAINT lu_voc_cascade_pkey UNIQUE (country_code, business_type_code, customer_code)
);

GRANT SELECT ON lookup.lu_voc_cascade TO anon, authenticated, service_role;

ALTER TABLE lookup.lu_voc_cascade ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lu_voc_cascade_select" ON lookup.lu_voc_cascade
  FOR SELECT TO anon, authenticated, service_role
  USING (true);

-- 2. upsert RPC (임포트 파이프라인 전용, SECURITY DEFINER)
CREATE OR REPLACE FUNCTION upsert_voc_cascade_batch(p_rows jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, raw, lookup
AS $$
DECLARE
  r jsonb;
BEGIN
  FOR r IN SELECT * FROM jsonb_array_elements(p_rows)
  LOOP
    INSERT INTO lookup.lu_voc_cascade (country_code, business_type_code, customer_code)
    VALUES (
      r->>'country_code',
      r->>'business_type_code',
      r->>'customer_code'
    )
    ON CONFLICT (country_code, business_type_code, customer_code) DO NOTHING;
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION upsert_voc_cascade_batch(jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION upsert_voc_cascade_batch(jsonb) TO service_role;

-- 3. get_voc_* RPC 업데이트: raw.equipment → lookup.lu_voc_cascade
--    시그니처 동일, 구현만 교체 → 앱 코드 변경 없음

CREATE OR REPLACE FUNCTION get_voc_countries()
RETURNS TABLE(code text, name_ko text)
LANGUAGE sql STABLE
SET search_path = public, lookup
AS $$
  SELECT DISTINCT l.code, l.name_ko
  FROM lookup.lu_countries l
  INNER JOIN lookup.lu_voc_cascade c ON c.country_code = l.code
  ORDER BY l.name_ko;
$$;

CREATE OR REPLACE FUNCTION get_voc_business_types(p_country_code text)
RETURNS TABLE(code text, name text)
LANGUAGE sql STABLE
SET search_path = public, lookup
AS $$
  SELECT DISTINCT l.code, l.name
  FROM lookup.lu_business_types l
  INNER JOIN lookup.lu_voc_cascade c ON c.business_type_code = l.code
  WHERE c.country_code = p_country_code
  ORDER BY l.name;
$$;

CREATE OR REPLACE FUNCTION get_voc_customers(p_country_code text, p_business_type_code text)
RETURNS TABLE(code text, name text, country_code text)
LANGUAGE sql STABLE
SET search_path = public, lookup
AS $$
  SELECT DISTINCT l.code, l.name, l.country_code
  FROM lookup.lu_customers l
  INNER JOIN lookup.lu_voc_cascade c ON c.customer_code = l.code
  WHERE c.country_code = p_country_code
    AND c.business_type_code = p_business_type_code
  ORDER BY l.name;
$$;

-- customer_line 은 lu_customer_lines.customer_code 로 직접 조회 가능
-- (lu_voc_cascade 불필요, 기존 3-인자/1-인자 오버로드 동일하게 유지)
CREATE OR REPLACE FUNCTION get_voc_customer_lines(
  p_country_code text,
  p_business_type_code text,
  p_customer_code text
)
RETURNS TABLE(code text, name text, customer_code text)
LANGUAGE sql STABLE
SET search_path = public, lookup
AS $$
  SELECT l.code, l.name, l.customer_code
  FROM lookup.lu_customer_lines l
  WHERE l.customer_code = p_customer_code
  ORDER BY l.name;
$$;

CREATE OR REPLACE FUNCTION get_voc_customer_lines(p_customer_code text)
RETURNS TABLE(code text, name text, customer_code text)
LANGUAGE sql STABLE
SET search_path = public, lookup
AS $$
  SELECT l.code, l.name, l.customer_code
  FROM lookup.lu_customer_lines l
  WHERE l.customer_code = p_customer_code
  ORDER BY l.name;
$$;
