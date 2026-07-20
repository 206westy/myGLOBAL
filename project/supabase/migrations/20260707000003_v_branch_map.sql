-- ============================================================
-- Migration: v_branch_map 뷰 승격 (전제: 20260707000002 적용됨)
--
-- customer_line → branch(office) 매핑을 각 MV 의 인라인 CTE 에서
-- 공용 뷰로 승격한다. 이후 다른 인덱스 MV(Setup Rework 등)는
--   left join v_branch_map bm using (customer_line_code)
-- 한 줄로 브랜치 디멘전을 얻는다. 매핑 규칙 수정도 이 뷰 한 곳에서.
--
-- 키는 customer_line_code 기준 distinct on — 라인명 중복/브랜치 중복이
-- 있어도 라인 코드당 브랜치 1개를 보장해 팩트 카운트가 부풀지 않는다.
-- ============================================================

create or replace view v_branch_map as
select distinct on (l.code)
  l.code   as customer_line_code,
  b.office as branch
from lookup.lu_customer_lines l
join public.branches b on b.customer_line_name = l.name
where b.office is not null
order by l.code, b.updated_at desc;

comment on view v_branch_map is
  'customer_line_code → branch(office) 1:1 매핑. 브랜치 전용 lu_* 가 없어 branches(D2) 에서 파생. MV 들이 참조하므로 refresh 시점 기준으로 반영된다.';

grant select on v_branch_map to anon, authenticated, service_role;

-- ------------------------------------------------------------
-- MV 재생성: 인라인 branch_map CTE → v_branch_map 참조 (컬럼 동일)
-- ------------------------------------------------------------
drop materialized view if exists mv_maint_rework_monthly;

create materialized view mv_maint_rework_monthly as
select
  date_trunc('month', so.work_start_date)::date as month,
  so.country_code,
  so.customer_code,
  so.customer_line_code,
  bm.branch,
  so.model_code,
  so.business_type_code,
  so.act_type_code,
  so.warranty_code,
  so.cost_type_code,
  so.defect_code,
  so.cause_code,
  so.module,
  so.chamber,
  so.part_group_code,

  count(*)                                                            as order_cnt,
  count(*) filter (where maint_is_rework(so.priority_code))           as rework_cnt,
  count(*) filter (where so.priority_code = '6')                      as rework_1st_cnt,
  count(*) filter (where so.priority_code = '7')                      as rework_2nd_cnt,
  count(*) filter (where so.priority_code = '8')                      as rework_3rd_cnt,
  coalesce(sum(so.total_working_time_min), 0)::bigint                 as work_min_sum,
  coalesce(sum(so.total_working_time_min)
    filter (where maint_is_rework(so.priority_code)), 0)::bigint      as rework_work_min_sum

from raw.service_orders so
left join v_branch_map bm on bm.customer_line_code = so.customer_line_code
where so.order_type_code = 'ZCS1'
  and so.work_start_date is not null
group by 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15;

create unique index idx_mv_mrm on mv_maint_rework_monthly (
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(branch, ''),
  coalesce(model_code, ''),
  coalesce(business_type_code, ''), coalesce(act_type_code, ''),
  coalesce(warranty_code, ''), coalesce(cost_type_code, ''),
  coalesce(defect_code, ''), coalesce(cause_code, ''),
  coalesce(module, ''), coalesce(chamber, ''),
  coalesce(part_group_code, '')
);

drop materialized view if exists mv_maint_rework_equipment;

create materialized view mv_maint_rework_equipment as
select
  so.equip_no,
  date_trunc('month', so.work_start_date)::date as month,
  so.country_code,
  so.customer_code,
  so.customer_line_code,
  bm.branch,
  so.model_code,
  so.business_type_code,

  count(*)                                                            as order_cnt,
  count(*) filter (where maint_is_rework(so.priority_code))           as rework_cnt,
  count(*) filter (where so.priority_code = '6')                      as rework_1st_cnt,
  count(*) filter (where so.priority_code = '7')                      as rework_2nd_cnt,
  count(*) filter (where so.priority_code = '8')                      as rework_3rd_cnt,
  coalesce(sum(so.total_working_time_min), 0)::bigint                 as work_min_sum,
  coalesce(sum(so.total_working_time_min)
    filter (where maint_is_rework(so.priority_code)), 0)::bigint      as rework_work_min_sum,
  max(so.work_start_date) filter (where maint_is_rework(so.priority_code))
                                                                      as last_rework_date

from raw.service_orders so
left join v_branch_map bm on bm.customer_line_code = so.customer_line_code
where so.order_type_code = 'ZCS1'
  and so.work_start_date is not null
  and so.equip_no is not null
group by 1, 2, 3, 4, 5, 6, 7, 8;

create unique index idx_mv_mre on mv_maint_rework_equipment (
  equip_no,
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(branch, ''),
  coalesce(model_code, ''), coalesce(business_type_code, '')
);

grant select on mv_maint_rework_monthly, mv_maint_rework_equipment
  to anon, authenticated, service_role;

select 'v_branch_map migration applied' as result;
