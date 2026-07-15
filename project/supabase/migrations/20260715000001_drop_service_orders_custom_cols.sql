-- ============================================================
-- Migration: service_orders 커스텀 파생 컬럼 12개 제거 (D0 정화)
--
-- 배경: SAP ZCSR0070D_MAINT 추출 정책이 바뀌어 CSV 헤더가 `Plant` 에서
-- 끝난다(이전에는 Plant 뒤로 13개 컬럼이 더 있었다). 사라진 13개는
-- order_title 파싱·priority 판정 등으로 만들어진 **커스텀 파생값**이라
-- D0(임포트 raw 팩트) 성격에 맞지 않는다. 필요해지면 D1 룩업/D2/MV 로
-- 다시 만든다.
--
-- 제거 대상 = CSV 매핑 11개 + 생성컬럼 1개:
--   rework, rework_check, year, month, title_true_false,
--   position, part_name, work_type, title_sort, module, chamber
--   + part_group_code (generated always as right(title_sort,2))
-- CSV 의 `Create`/`Approval` 은 애초에 csvHeaderMap 에 없어 DB 영향 없음.
-- (`Create At`/`Approval Date` = created_at/approval_date 는 새 CSV 에도
--  그대로 있으므로 건드리지 않는다.)
--
-- 안전성 근거(적용 전 실측):
--   rework       : 전 46,957행 중 true 0건 — 이미 사망. 2026-07-07 마이그레이션이
--                  리워크 판정을 maint_is_rework(priority_code) 로 이관했다.
--   rework_check : maint_is_rework(priority_code) 와 불일치 0건 — 완전 중복.
--   나머지 9개   : 애플리케이션 읽기 참조 0건.
--   module/chamber/part_group_code : maint-quality 피처의 필터 디멘전으로만 쓰임
--                  (14 → 11). Heatmap·Chronic·Detail(기여도)·Overview 는 무영향.
--
-- 연쇄 영향:
--   mv_maint_rework_monthly      : 디멘전 3개 제거 후 재생성 (35,230 → ~23,479행)
--   mv_monthly_part_stats        : part_group_code 가 존재 이유 → 삭제 (앱 참조 0)
--   mv_equipment_monthly_summary : affected_modules 제거 후 재생성 (앱 참조 0)
--   lookup.lu_part_groups        : 0행·의존성 0 → 삭제
--   자동 삭제되는 인덱스 6개     : idx_so_rework, idx_so_work_type, idx_so_module,
--                                  idx_so_chamber, idx_so_part_group, idx_so_part_analysis
--                                  (defect_code/cause_code 는 단독 인덱스가 이미 있어 손실 없음)
--
-- RPC 화이트리스트·임포트 RPC 는 후속 20260715000002 에서 처리한다.
-- ============================================================

-- ------------------------------------------------------------
-- 1. 컬럼에 물려 있는 MV 선(先) 제거 (drop column 이 cascade 되지 않도록)
-- ------------------------------------------------------------
drop materialized view if exists mv_monthly_part_stats;
drop materialized view if exists mv_equipment_monthly_summary;
drop materialized view if exists mv_maint_rework_monthly;

-- ------------------------------------------------------------
-- 2. D0 컬럼 제거
--    part_group_code 는 title_sort 파생 생성컬럼이라 함께 지운다.
--    인덱스 6개는 컬럼과 함께 자동 삭제된다.
-- ------------------------------------------------------------
alter table raw.service_orders
  drop column if exists part_group_code,
  drop column if exists title_sort,
  drop column if exists title_true_false,
  drop column if exists module,
  drop column if exists chamber,
  drop column if exists position,
  drop column if exists part_name,
  drop column if exists work_type,
  drop column if exists rework,
  drop column if exists rework_check,
  drop column if exists year,
  drop column if exists month;

-- ------------------------------------------------------------
-- 3. mv_maint_rework_monthly 재생성 (디멘전 15 → 12)
--    측정값·필터 조건은 그대로. module/chamber/part_group_code 만 빠진다.
-- ------------------------------------------------------------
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
group by 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12;

create unique index idx_mv_mrm on mv_maint_rework_monthly (
  coalesce(month, '1970-01-01'::date),
  coalesce(country_code, ''), coalesce(customer_code, ''),
  coalesce(customer_line_code, ''), coalesce(branch, ''),
  coalesce(model_code, ''),
  coalesce(business_type_code, ''), coalesce(act_type_code, ''),
  coalesce(warranty_code, ''), coalesce(cost_type_code, ''),
  coalesce(defect_code, ''), coalesce(cause_code, '')
);

-- ------------------------------------------------------------
-- 4. mv_equipment_monthly_summary 재생성 (affected_modules 제거)
-- ------------------------------------------------------------
create materialized view mv_equipment_monthly_summary as
select
  so.equip_no,
  e.model_code,
  e.country_code,
  e.customer_line_code,
  date_trunc('month', so.work_start_date)::date as month,
  count(*) as total_calls,
  count(*) filter (where maint_is_rework(so.priority_code)) as rework_calls,
  round(avg(so.total_working_time_min), 1) as avg_work_time,
  count(distinct so.defect_code) as unique_defect_codes,
  count(distinct so.cause_code) as unique_cause_codes
from raw.service_orders so
join raw.equipment e on so.equip_no = e.equip_no
where so.work_start_date is not null
group by 1, 2, 3, 4, 5;

create unique index idx_mv_ems on mv_equipment_monthly_summary (equip_no, month,
  coalesce(model_code, ''), coalesce(country_code, ''), coalesce(customer_line_code, ''));

grant select on mv_maint_rework_monthly, mv_equipment_monthly_summary
  to anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 5. lu_part_groups 제거
--    0행이고 FK·뷰 의존성이 실 DB 기준 0건이다. (과거 CIP/Strategy 피처의
--    screening_results·cip_items FK 는 해당 피처 폐기 시 함께 drop 됐다.)
-- ------------------------------------------------------------
drop table if exists lookup.lu_part_groups;

-- ------------------------------------------------------------
-- 6. refresh_all_materialized_views 재정의 (4 MV → 3 MV)
-- ------------------------------------------------------------
create or replace function refresh_all_materialized_views()
returns void
language plpgsql
set search_path = public, raw, lookup
as $$
begin
  refresh materialized view mv_equipment_monthly_summary;
  refresh materialized view mv_maint_rework_monthly;
  refresh materialized view mv_maint_rework_equipment;
end;
$$;

select 'drop_service_orders_custom_cols migration applied' as result;
