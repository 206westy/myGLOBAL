-- ============================================================
-- Migration: Strategy 인프라 전체 폐기
--
-- 배경: Strategy 탭(Discovery/Kanban/Gantt + 6단계 Workflow)을
--       컨셉 변경으로 폐기. 신규 컨셉 작업 전 단계로 관련 DB 객체를
--       모두 정리한다. 공유 인프라(equipment, service_orders, lu_*,
--       branches, personnel, customers, users, CCB)는 건드리지 않는다.
--
-- 영향 범위:
--   - 테이블 15개 (cip_*, screening_*, so_description*, notifications)
--   - 머티리얼라이즈드 뷰 1개 (mv_cip_dashboard)
--   - 뷰 2개 (v_action_queue, v_action_queue_counts)
--   - 함수 7개 (cip 번호 생성기, screening 추천기, 4개 RPC, 1개 트리거 함수)
--   - refresh_all_materialized_views() 재정의 (mv_cip_dashboard 라인 제거)
--
-- 모든 DROP은 if exists + cascade — 재실행 안전.
-- ============================================================

-- 1) 함수/RPC 먼저 제거 (이후 객체가 트리거/뷰로 의존할 수 있음)
drop function if exists public.get_evidence_12month(text, text, text) cascade;
drop function if exists public.get_cip_timeline(text) cascade;
drop function if exists public.get_or_create_rollout_for_cip(text) cascade;
drop function if exists public.search_ccb_by_text(text, text, text, text, int) cascade;
drop function if exists public.generate_screening_recommendation(uuid) cascade;
drop function if exists public.trg_screening_results_ai_recommendation() cascade;
drop function if exists public.generate_cip_no() cascade;

-- 2) 뷰 제거
drop view if exists public.v_action_queue_counts cascade;
drop view if exists public.v_action_queue cascade;

-- 3) 머티리얼라이즈드 뷰 제거
drop materialized view if exists public.mv_cip_dashboard cascade;

-- 4) 테이블 제거 (FK 의존 역순 — cascade로 안전)
drop table if exists public.notifications cascade;
drop table if exists public.cip_investigation_photos cascade;
drop table if exists public.cip_linked_orders cascade;
drop table if exists public.cip_rollout_targets cascade;
drop table if exists public.cip_rollouts cascade;
drop table if exists public.cip_test_plans cascade;
drop table if exists public.cip_attachments cascade;
drop table if exists public.cip_comments cascade;
drop table if exists public.cip_stage_history cascade;
drop table if exists public.cip_solution_intake_sessions cascade;
drop table if exists public.cip_items cascade;
drop table if exists public.screening_hints cascade;
drop table if exists public.screening_results cascade;
drop table if exists public.so_description_hints cascade;
drop table if exists public.so_descriptions cascade;

-- 5) refresh_all_materialized_views() 재정의 — mv_cip_dashboard 제거
create or replace function public.refresh_all_materialized_views()
returns void
language plpgsql
as $$
begin
  refresh materialized view mv_monthly_part_stats;
  refresh materialized view mv_equipment_monthly_summary;
end;
$$;
