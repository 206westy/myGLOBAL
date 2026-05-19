-- ============================================================
-- Phase 2: v_action_queue 뷰의 branches JOIN 을 branch_id 기반으로 교체
-- ============================================================
-- 목적:
--   Phase 1 에서 추가한 screening_results.branch_id / cip_items.branch_id
--   FK 를 실제 JOIN 키로 사용하도록 v_action_queue 뷰 재정의.
--
-- 변경:
--   기존: left join branches b on sr.customer_line_code = b.customer_line_code
--   변경: left join branches b on b.id = sr.branch_id
--
-- 비파괴:
--   - branches.customer_line_code 컬럼은 그대로 유지 (Phase 3 에서 제거 예정)
--   - 뷰의 select 절은 그대로 — b.customer_line_name 표시 / coalesce 동작 동일
--   - get_evidence_12month / get_cip_timeline RPC 는 branches JOIN 없어서 변경 없음
-- ============================================================

create or replace view v_action_queue as
select
  'screening:' || sr.id::text as card_id,
  'detect'::text as tab,
  case when sr.status = 'alert' then 'STEP_01' else 'STEP_02' end as step,
  case when sr.status = 'alert' then 'HIGH'
       when coalesce(sr.cusum_value, 0) > coalesce(sr.cusum_ucl, 0) then 'HIGH'
       else 'MEDIUM' end as priority,
  case when sr.status = 'alert' then 'URGENT'
       when sr.status = 'watch' and coalesce(sr.trend_p_value, 1) < 0.1 then 'NORMAL'
       else 'REFERENCE' end as urgency_group,
  null::text as cip_no,
  sr.id as source_id,
  format('%s · %s · %s',
    coalesce(lu_m.name, sr.model_code),
    coalesce(b.customer_line_name, sr.customer_line_code),
    coalesce(lu_pg.name, sr.part_group_code)) as title,
  format('%s calls · %s/%s equipment affected',
    sr.call_count::text,
    coalesce(sr.affected_equip_count, 0)::text,
    coalesce(sr.total_equip_count, 0)::text) as context_line,
  sr.ai_recommendation,
  sr.created_at,
  null::timestamptz as sla_deadline,
  jsonb_build_object(
    'year_month', sr.year_month,
    'model_code', sr.model_code, 'model_name', lu_m.name,
    'customer_line_code', sr.customer_line_code, 'customer_line_name', b.customer_line_name,
    'part_group_code', sr.part_group_code, 'part_group_name', lu_pg.name,
    'screening_status', sr.status,
    'call_count', sr.call_count,
    'cusum_value', sr.cusum_value, 'cusum_ucl', sr.cusum_ucl,
    'trend_slope', sr.trend_slope, 'trend_p_value', sr.trend_p_value,
    'affected_equip_count', sr.affected_equip_count,
    'total_equip_count', sr.total_equip_count) as meta
from screening_results sr
left join lu_models lu_m on sr.model_code = lu_m.code
left join branches b on b.id = sr.branch_id                       -- ← Phase 2 변경
left join lu_part_groups lu_pg on sr.part_group_code = lu_pg.code
where sr.status in ('alert', 'watch')
  and not exists (select 1 from cip_items ci where ci.screening_result_id = sr.id)

union all

select
  'cip:' || ci.id::text as card_id,
  case
    when ci.stage in ('registered', 'investigating') then 'investigate'
    when ci.stage in ('searching_solution', 'developing_solution') then 'solve'
    when ci.stage in ('lab_transferred', 'lab_responded') then 'develop'
    when ci.stage in ('testing', 'verifying') then 'validate'
    when ci.stage in ('rolling_out', 'completed') then 'deploy'
    else 'detect'
  end as tab,
  ('STEP_' || lpad(case ci.stage
    when 'registered' then '02' when 'investigating' then '03'
    when 'searching_solution' then '04' when 'developing_solution' then '05'
    when 'lab_transferred' then '06' when 'lab_responded' then '07'
    when 'testing' then '08' when 'verifying' then '09'
    when 'rolling_out' then '10' when 'completed' then '10'
    else '00' end, 2, '0')) as step,
  coalesce(ci.action_priority, 'MEDIUM') as priority,
  case
    when ci.sla_deadline is not null and ci.sla_deadline < now() then 'URGENT'
    when ci.sla_deadline is not null and ci.sla_deadline < now() + interval '3 days' then 'URGENT'
    when ci.action_priority = 'HIGH' then 'URGENT'
    when ci.stage in ('completed', 'cancelled') then 'REFERENCE'
    else 'NORMAL'
  end as urgency_group,
  ci.cip_no,
  ci.id as source_id,
  coalesce(
    nullif(ci.title, ''),
    format('%s · %s · %s',
      coalesce(lu_m.name, ci.model_code, '?'),
      coalesce(b.customer_line_name, ci.customer_line_code, '?'),
      coalesce(lu_pg.name, ci.target_part_group, '?'))) as title,
  format('%s · %s',
    coalesce(lu_m.name, ci.model_code, '?'),
    coalesce(b.customer_line_name, ci.customer_line_code, '?')) as context_line,
  ci.ai_recommendation,
  ci.created_at,
  ci.sla_deadline,
  jsonb_build_object(
    'stage', ci.stage,
    'journey_type', ci.journey_type,
    'assigned_engineer', ci.assigned_engineer,
    'assigned_manager', ci.assigned_manager,
    'equip_no', ci.equip_no,
    'model_code', ci.model_code, 'model_name', lu_m.name,
    'customer_line_code', ci.customer_line_code, 'customer_line_name', b.customer_line_name,
    'part_group_code', ci.target_part_group, 'part_group_name', lu_pg.name,
    'symptom', ci.symptom) as meta
from cip_items ci
left join lu_models lu_m on ci.model_code = lu_m.code
left join branches b on b.id = ci.branch_id                       -- ← Phase 2 변경
left join lu_part_groups lu_pg on ci.target_part_group = lu_pg.code
where ci.stage not in ('cancelled');

comment on view v_action_queue is
  'Unified action queue. PRD v3.2 + branch_id FK migration: title shows lookup names; branches joined via branch_id.';
