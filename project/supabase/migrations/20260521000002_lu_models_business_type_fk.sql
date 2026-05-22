-- ============================================================
-- Migration: lu_models.business_type_code FK 추가
--
-- 도메인 규칙: 모델(lu_models) ↔ 사업유형(lu_business_types)은 1:1.
-- 기존 스키마는 business_type_code를 fact 테이블(equipment, service_orders 등)에만
-- 두었으나, 모델 자체의 정적 속성이므로 lu_models에 정규화한다.
--
-- 1) 컬럼 추가 + 인덱스
-- 2) equipment 기반 백필 (DISTINCT model_code, business_type_code)
-- 3) upsert_lookup_models_batch RPC 갱신 — 다음 임포트부터 자동 채움
-- ============================================================

-- 1. 컬럼 추가 (nullable; 백필/임포트로 점진적 채움)
alter table lu_models
  add column if not exists business_type_code text
    references lu_business_types(code);

create index if not exists idx_lu_models_business_type_code
  on lu_models(business_type_code);

-- 2. 기존 행 백필 — equipment 테이블의 (model_code, business_type_code) 페어로 채움.
--    도메인 전제상 모델당 단일 business_type이므로 DISTINCT로 충분.
--    혹시라도 충돌이 생기면 가장 많이 등장한 값을 채택 (mode), 동률은 임의.
with model_bt as (
  select
    model_code,
    mode() within group (order by business_type_code) as business_type_code
  from equipment
  where model_code is not null
    and business_type_code is not null
  group by model_code
)
update lu_models m
   set business_type_code = mb.business_type_code
  from model_bt mb
 where m.code = mb.model_code
   and m.business_type_code is null
   and exists (select 1 from lu_business_types bt where bt.code = mb.business_type_code);

-- 3. upsert_lookup_models_batch RPC 갱신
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
        row_data->>'code', row_data->>'name',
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
