-- ============================================================
-- Phase 3: branches.customer_line_code 제거 + 자동 매칭 트리거 폐기
-- ============================================================
-- 배경:
--   branches.customer_line_code 값이 부정확해서 SAP 측 매칭이 신뢰할 수 없음.
--   Phase 1/2 에서 도입한 branch_id (uuid FK) 가 이제 매핑의 단일 출처.
--   자동 채움 트리거는 부정확한 키를 사용하므로 제거.
--
-- 적용 후 운영 흐름:
--   - 신규 SAP 임포트 → 트랜잭션 행의 branch_id 는 NULL 로 insert
--   - admin 이 Branch 페이지 / 인원 폼 등에서 사후 수동 매핑
--   - 기존 백필된 branch_id 값은 그대로 유지 (Phase 1 에서 매핑된 183 행)
--
-- 비가역:
--   customer_line_code 컬럼과 그 안의 데이터가 영구 제거됨. 백업 권장.
-- ============================================================


-- 1. 자동 매칭 트리거 제거
drop trigger if exists trg_screening_results_set_branch_id on screening_results;
drop trigger if exists trg_cip_items_set_branch_id on cip_items;

-- 2. 트리거 함수 제거 (다른 곳에서 안 씀)
drop function if exists set_branch_id_from_customer_line_code();

-- 3. branches.customer_line_code 컬럼 제거
--    (UNIQUE 제약과 그 인덱스도 함께 자동 drop)
alter table branches drop column if exists customer_line_code;
