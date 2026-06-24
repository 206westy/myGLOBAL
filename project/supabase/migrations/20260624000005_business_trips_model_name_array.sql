-- ============================================================
-- Migration: business_trips.model_name single text → text[]
-- 출장 하나에 여러 model 을 다룰 수 있도록 다중 값 지원.
-- 기존 단일 값은 array 로 lift; null/빈문자열은 '{}' 로 변환.
-- 멱등: 이미 text[] 로 적용된 환경에서 다시 실행해도 안전.
-- ============================================================

do $$
declare
  current_type text;
begin
  select data_type into current_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'business_trips'
    and column_name = 'model_name';

  -- 'text' 면 단일 컬럼 → text[] 로 변환
  if current_type = 'text' then
    alter table business_trips
      alter column model_name type text[]
      using case
        when model_name is null or model_name = '' then '{}'::text[]
        else array[model_name]
      end;
  end if;
end $$;

-- 이후 단계는 단순 ALTER 라 멱등 (이미 적용돼 있어도 no-op 에 가깝게 동작)
update business_trips set model_name = '{}' where model_name is null;

alter table business_trips
  alter column model_name set default '{}',
  alter column model_name set not null;
