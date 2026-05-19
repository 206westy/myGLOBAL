-- ============================================================
-- Migration: Drop employees table (ZCSR0210 import target)
-- ============================================================
-- 이유:
--   ZCSR0210 (인원마스터) 임포트는 더 이상 사용하지 않음.
--   동일 도메인은 personnel 테이블 + /admin/worker UI 로 대체됨.
--   employees 테이블은 앱 코드/뷰/FK 어디서도 참조되지 않음.
--
-- 적용 후 다음도 함께 정리됨 (cascade):
--   - 인덱스: idx_emp_worker_id, idx_emp_country, idx_emp_subsidiary,
--             idx_emp_branch, idx_emp_active
--   - 트리거: trg_employees_updated
--   - RPC: upsert_employees_batch(jsonb) 는 명시적으로 drop
-- ============================================================

drop function if exists upsert_employees_batch(jsonb);

drop table if exists employees cascade;
