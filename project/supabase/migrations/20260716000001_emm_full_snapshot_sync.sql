-- ============================================================
-- Migration: equipment_monthly_metrics 전체 스냅샷 동기화 (ZCSR0150)
--
-- 배경: ZCSR0150(설비 월별 가동)은 "매월 **전체** 추출"이 원칙인 스냅샷
-- 데이터인데, 임포트가 업서트(INSERT/UPDATE)만 하고 **DELETE 를 안 했다**.
-- 그래서 SAP 추출에서 설비가 빠져도 예전 행이 DB 에 영원히 남았다.
--
-- 실측(2026-07-16): CSV 718,380행 vs DB 723,330행.
--   - CSV 에 있는데 DB 에 없음  : 0건  (유실 없음)
--   - 값 불일치                 : 0건
--   - DB 에만 있음(유령)        : 4,950건 = 설비 33대 × 6 division × 25개월
-- 이 33대는 ZCSR0150 뿐 아니라 **ZCSR0010 설비마스터에도 없다**. 두 추출이
-- 독립적으로 제외했으므로 SAP 에서 정리된 설비로 판단. 그대로 두면 대시보드
-- 집계에 유령 가동시간으로 잡힌다.
--
-- 이 마이그레이션은 두 가지를 한다:
--   1) 지금 남아 있는 유령 33대를 일회성으로 제거
--   2) 앞으로 임포트마다 자동 동기화하는 RPC 추가
--
-- ⚠️ 삭제 범위를 **CSV 에 존재하는 월(p_year_months) 안으로만** 한정한다.
--    "CSV 에 없으면 전부 삭제" 로 만들면, 추출이 롤링 윈도우로 바뀌는 순간
--    (예: 202401 이 빠지고 202607 이 들어옴) 과거 이력이 통째로 날아간다.
--    CSV 가 다루지 않는 월은 건드리지 않는다.
-- ============================================================

-- ------------------------------------------------------------
-- 1. 일회성 정리 — 유령 설비 33대 (2026-07-16 ZCSR0150 기준 실측)
--    CSV·설비마스터 양쪽에 모두 없는 설비. 4,950행 삭제 예상.
-- ------------------------------------------------------------
delete from raw.equipment_monthly_metrics
where sap_equip_no in (
  '20000150', '20000154', '20000277', '20000359', '20000482', '20000487',
  '20000491', '20000502', '20000537', '20000540', '20000574', '20000639',
  '20000640', '20000643', '20000697', '20000740', '20000741', '20000793',
  '20000823', '20001359', '20001369', '20001370', '20001372', '20001451',
  '20001465', '20001573', '20003119', '20003596', '20003602', '20004123',
  '20004397', '20005633', '20006079'
);

-- ------------------------------------------------------------
-- 2. 동기화 RPC — 임포트 마지막에 호출
--
--    p_sap_equip_nos : 이번 CSV 에 있던 설비 전체 (약 3,991개)
--    p_year_months   : 이번 CSV 가 다루는 월 전체 (약 30개)
--
--    → p_year_months 범위 안에서, CSV 에 없는 설비의 행을 삭제한다.
--    업서트가 끝난 뒤 호출해야 한다(순서 중요).
--
--    설비 단위로만 지운다. division 은 고정 6종이라 설비가 살아 있는데
--    division 만 빠지는 경우는 상정하지 않는다. 그런 사례가 생기면
--    (sap_equip_no, division) 쌍 기준으로 확장할 것.
-- ------------------------------------------------------------
create or replace function public.sync_equipment_monthly_metrics(
  p_sap_equip_nos text[],
  p_year_months   text[]
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'raw', 'lookup'
as $function$
declare
  v_deleted int := 0;
  v_equips  text[];
begin
  -- 방어: 빈 배열이 들어오면 전 행 삭제로 이어지므로 즉시 중단.
  if p_sap_equip_nos is null or array_length(p_sap_equip_nos, 1) is null then
    raise exception 'sync aborted: p_sap_equip_nos is empty';
  end if;
  if p_year_months is null or array_length(p_year_months, 1) is null then
    raise exception 'sync aborted: p_year_months is empty';
  end if;

  select array_agg(distinct sap_equip_no) into v_equips
  from raw.equipment_monthly_metrics
  where year_month = any (p_year_months)
    and not (sap_equip_no = any (p_sap_equip_nos));

  delete from raw.equipment_monthly_metrics
  where year_month = any (p_year_months)
    and not (sap_equip_no = any (p_sap_equip_nos));

  get diagnostics v_deleted = row_count;

  return jsonb_build_object(
    'deleted_count',  v_deleted,
    'deleted_equips', coalesce(v_equips, '{}')
  );
end;
$function$;

comment on function public.sync_equipment_monthly_metrics(text[], text[]) is
  'ZCSR0150 전체 스냅샷 동기화. p_year_months 범위 안에서 CSV(p_sap_equip_nos)에 없는 설비의 행을 삭제한다. 업서트 이후 호출. CSV 가 다루지 않는 월은 보존한다.';

-- 쓰기 RPC 는 service_role 만 (20260629 restrict_write_rpc_execute 정책)
revoke execute on function public.sync_equipment_monthly_metrics(text[], text[]) from anon, authenticated;
grant  execute on function public.sync_equipment_monthly_metrics(text[], text[]) to service_role;

select 'emm_full_snapshot_sync migration applied' as result;
