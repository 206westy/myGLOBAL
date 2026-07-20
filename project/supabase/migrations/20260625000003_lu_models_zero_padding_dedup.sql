-- ============================================================
-- Migration: lu_models 제로패딩 유령중복 정리 + 모델코드 정규화
--
-- 문제: SAP T-code 별 CSV 가 같은 모델을 다른 제로패딩으로 내보낸다.
--   - 설비마스터(ZCSR0010)  : "033" (segment/platform/business_type 채움)
--   - 서비스오더(ZCSR0070D) : "33"  (business_type 만, segment/platform NULL)
-- lu_models PK 가 code 라 "033" 과 "33" 이 별개 모델로 두 번 적재되어
-- 분류값 NULL 인 유령 행 42개가 생겼고, fact 테이블의 model_code 도
-- 패딩/비패딩으로 쪼개졌다.
--
-- 해법(정규 형태 = 앞자리 0 제거, "033"->"33"):
--   1. 정규화 헬퍼 함수
--   2. 모든 패딩 코드의 정규 행 보장(짝 없는 단독 패딩은 정규 코드로 복제 insert)
--   3. 패딩 쌍둥이의 분류값을 정규(비패딩) 행으로 백필
--   4. model_code 를 가진 모든 테이블 정규화(패딩 제거)
--   5. 고아가 된 패딩 lu_models 행 삭제
--   6. upsert_lookup_models_batch 하드닝 — code 를 항상 정규화해 저장
--      (이후 "033" 이 직접 들어와도 "33" 과 자동 병합, 중복 재발 방지)
--
-- 참고: 패딩 코드 54개 = 비패딩 쌍둥이 있는 42개(병합) + 단독 패딩 12개(rename).
-- ============================================================

-- 1. 정규화 헬퍼 (immutable; RPC 와 백필 양쪽에서 재사용)
create or replace function normalize_model_code(p text)
returns text language sql immutable as $$
  select case
    when p is null then null
    when btrim(p) = '' then btrim(p)
    when regexp_replace(btrim(p), '^0+', '') = '' then '0'
    else regexp_replace(btrim(p), '^0+', '')
  end
$$;

-- 2. 모든 패딩 코드("033","026"…)의 정규 행을 보장한다.
--    - 쌍둥이("33")가 이미 있으면 skip(on conflict).
--    - 단독 패딩("026"만 존재)은 정규 코드("26")로 분류값까지 복제 insert.
--    이로써 이후 fact 재지정 시 FK 가 항상 만족된다.
insert into lu_models (code, name, segment_code, platform_code, business_type_code)
select normalize_model_code(p.code), p.name, p.segment_code, p.platform_code, p.business_type_code
  from lu_models p
 where p.code <> normalize_model_code(p.code)
   and not exists (select 1 from lu_models c where c.code = normalize_model_code(p.code))
on conflict (code) do nothing;

-- 3. 패딩 쌍둥이("033")의 분류값을 정규 행("33")으로 백필.
--    정규 행이 NULL 인 컬럼만 채운다(coalesce). name 변형 없음(동일).
update lu_models c
   set segment_code       = coalesce(c.segment_code, p.segment_code),
       platform_code      = coalesce(c.platform_code, p.platform_code),
       business_type_code = coalesce(c.business_type_code, p.business_type_code),
       name               = coalesce(nullif(btrim(c.name), ''), p.name)
  from lu_models p
 where p.code <> normalize_model_code(p.code)         -- 패딩 행
   and c.code = normalize_model_code(p.code);          -- 그 정규 쌍둥이

-- 4a. 자연키 업서트 테이블(content_hash 없음) — 단순 정규화.
--     equipment/service_orders 는 FK 가 있으나 정규 행이 이미 존재하므로 안전.
--     model_code 는 conflict 키가 아니라(자연키=sap_equip_no/order_no 등) 단순 속성.
update equipment                 set model_code = normalize_model_code(model_code) where model_code is distinct from normalize_model_code(model_code);
update service_orders            set model_code = normalize_model_code(model_code) where model_code is distinct from normalize_model_code(model_code);
update equipment_monthly_metrics set model_code = normalize_model_code(model_code) where model_code is distinct from normalize_model_code(model_code);
update sales_forecast_domestic   set model_code = normalize_model_code(model_code) where model_code is distinct from normalize_model_code(model_code);

-- 4b. content_hash 식별 테이블(service_tasks / part_usage) — model_code 가
--     content_hash 구성에 포함(20260624000001)되므로 정규화 후 반드시 재해시한다.
--     안 하면 저장 해시와 차후 임포트 해시가 어긋나 중복 재적재된다.
--     패딩 행만 영향(part_usage 0행, service_tasks 일부)이므로 패딩 부분집합으로
--     한정한다. "정규화 후 해시"(= to_jsonb 에 stripped model_code 를 덮어 계산)를
--     미리 구해 충돌/중복을 먼저 제거한 뒤, model_code+content_hash 를 함께 갱신.
--       ① 기존 비패딩 행과 충돌하는 패딩 행 삭제(비패딩 보존)
--       ② 패딩 행끼리 같은 해시면 최신 1행만 유지
--       ③ 살아남은 패딩 행: model_code strip + content_hash 갱신

-- service_tasks ①
delete from service_tasks t
 where t.model_code ~ '^0+[0-9]'
   and exists (
     select 1 from service_tasks o
      where o.id <> t.id
        and o.model_code !~ '^0+[0-9]'
        and o.content_hash = service_task_content_hash(
              to_jsonb(t) || jsonb_build_object('model_code', normalize_model_code(t.model_code))));
-- service_tasks ②
delete from service_tasks t using (
  select id, row_number() over (
    partition by service_task_content_hash(
      to_jsonb(st) || jsonb_build_object('model_code', normalize_model_code(st.model_code)))
    order by imported_at desc nulls last, id desc
  ) rn
  from service_tasks st
  where st.model_code ~ '^0+[0-9]'
) d
 where t.id = d.id and d.rn > 1;
-- service_tasks ③
update service_tasks t
   set model_code   = normalize_model_code(t.model_code),
       content_hash = service_task_content_hash(
         to_jsonb(t) || jsonb_build_object('model_code', normalize_model_code(t.model_code)))
 where t.model_code ~ '^0+[0-9]';

-- part_usage ① (현재 패딩 0행이나 방어적으로 동일 처리)
delete from part_usage t
 where t.model_code ~ '^0+[0-9]'
   and exists (
     select 1 from part_usage o
      where o.id <> t.id
        and o.model_code !~ '^0+[0-9]'
        and o.content_hash = part_usage_content_hash(
              to_jsonb(t) || jsonb_build_object('model_code', normalize_model_code(t.model_code))));
-- part_usage ②
delete from part_usage t using (
  select id, row_number() over (
    partition by part_usage_content_hash(
      to_jsonb(pu) || jsonb_build_object('model_code', normalize_model_code(pu.model_code)))
    order by imported_at desc nulls last, id desc
  ) rn
  from part_usage pu
  where pu.model_code ~ '^0+[0-9]'
) d
 where t.id = d.id and d.rn > 1;
-- part_usage ③
update part_usage t
   set model_code   = normalize_model_code(t.model_code),
       content_hash = part_usage_content_hash(
         to_jsonb(t) || jsonb_build_object('model_code', normalize_model_code(t.model_code)))
 where t.model_code ~ '^0+[0-9]';

-- 5. 고아가 된 패딩 lu_models 행 삭제. fact 재지정 후 참조가 없어야 삭제.
delete from lu_models p
 where p.code <> normalize_model_code(p.code)
   and exists (select 1 from lu_models c where c.code = normalize_model_code(p.code))
   and not exists (select 1 from equipment e      where e.model_code = p.code)
   and not exists (select 1 from service_orders s where s.model_code = p.code);

-- 6. upsert_lookup_models_batch 하드닝 — code 를 항상 정규화해 저장.
--    null 로 기존 non-null 분류값을 덮지 않는 coalesce 로직은 유지.
create or replace function upsert_lookup_models_batch(p_rows jsonb)
returns jsonb as $$
declare
  row_data jsonb;
  success_count int := 0;
  error_count int := 0;
  errors jsonb := '[]'::jsonb;
begin
  for row_data in select * from jsonb_array_elements(p_rows)
  loop
    begin
      insert into lu_models (code, name, segment_code, platform_code, business_type_code)
      values (
        normalize_model_code(row_data->>'code'), row_data->>'name',
        nullif(row_data->>'segment_code',''),
        nullif(row_data->>'platform_code',''),
        nullif(row_data->>'business_type_code','')
      )
      on conflict (code) do update set
        name = excluded.name,
        segment_code = coalesce(excluded.segment_code, lu_models.segment_code),
        platform_code = coalesce(excluded.platform_code, lu_models.platform_code),
        business_type_code = coalesce(excluded.business_type_code, lu_models.business_type_code);
      success_count := success_count + 1;
    exception when others then
      error_count := error_count + 1;
      errors := errors || jsonb_build_object('code', row_data->>'code', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('success_count', success_count, 'error_count', error_count, 'errors', errors);
end;
$$ language plpgsql;

-- 7. 적용 결과 요약 1행 반환(전부 0 이어야 정상). Studio SQL editor 가
--    렌더할 결과가 없으면 프론트엔드 Zod 파서가 {code, formattedError} 에러를
--    표시하므로(실제 적용은 성공) 마지막에 SELECT 로 확인 행을 남긴다.
--    (전수 해시 스캔 같은 무거운 검증은 넣지 않는다 — 그 자체가 타임아웃 유발.)
select
  (select count(*) from lu_models where code ~ '^0+[0-9]')                              as models_padded_left,
  (select count(*) from lu_models where segment_code is null and platform_code is null) as null_class_left,
  (select count(*) from equipment where model_code ~ '^0+[0-9]')                        as eq_padded_left,
  (select count(*) from service_tasks where model_code ~ '^0+[0-9]')                    as st_padded_left;
