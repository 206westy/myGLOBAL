-- ============================================================
-- Migration: get_maint_rework_contribution 필터 화이트리스트 정리
--            (전제: 20260715000001 적용됨)
--
-- module/chamber/part_group_code 컬럼이 사라졌으므로 filter_allowed 에서 제거한다.
-- 14 → 11. 분해 계층(levels = country_code → branch → model_code → defect_code)은
-- 이 컬럼들을 쓰지 않으므로 Detail 탭 기여도 분해 로직 자체는 변경 없음.
--
-- 본문은 20260710000001 정의와 동일하며 filter_allowed 배열만 다르다.
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_maint_rework_contribution(p_path text[] DEFAULT '{}'::text[], p_filters jsonb DEFAULT '{}'::jsonb, p_p0_from date DEFAULT NULL::date, p_p0_to date DEFAULT NULL::date, p_p1_from date DEFAULT NULL::date, p_p1_to date DEFAULT NULL::date)
 RETURNS TABLE(group_key text, level integer, delta numeric, rate_p0 numeric, rate_p1 numeric, weight_p0 numeric, weight_p1 numeric, has_children boolean, order_cnt_p0 bigint, order_cnt_p1 bigint, rework_cnt_p0 bigint, rework_cnt_p1 bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare
  levels     constant text[] := array['country_code', 'branch', 'model_code', 'defect_code'];
  filter_allowed constant text[] := array[
    'country_code', 'customer_code', 'customer_line_code', 'branch', 'model_code',
    'business_type_code', 'act_type_code', 'warranty_code', 'cost_type_code',
    'defect_code', 'cause_code'
  ];
  depth      int := coalesce(array_length(p_path, 1), 0);
  child_dim  text;
  child_lvl  int;
  is_leaf    boolean;
  path_sql   text := 'true';
  filter_sql text := 'true';
  span_sql   text;
  k          text;
  vals       text[];
  i          int;
  oc0        bigint;
  oc1        bigint;
begin
  -- 리프(defect) 도달 → 자식 없음
  if depth >= array_length(levels, 1) then
    return;
  end if;

  child_lvl := depth + 1;
  child_dim := levels[child_lvl];
  is_leaf   := child_lvl = array_length(levels, 1);  -- 자식이 defect 이면 리프

  -- 드릴 경로: levels[i] = p_path[i]
  for i in 1 .. depth loop
    path_sql := path_sql || format(' and %I = %L', levels[i], p_path[i]);
  end loop;

  -- 전역 필터 (path 와 무관하게 전역 총계·자식 모두에 적용)
  for k in select jsonb_object_keys(p_filters) loop
    if not (k = any (filter_allowed)) then
      raise exception 'invalid filter key: %', k;
    end if;
    select coalesce(array_agg(v), '{}') into vals
    from jsonb_array_elements_text(p_filters -> k) v;
    if array_length(vals, 1) is null then
      continue;  -- 빈 배열 = All
    end if;
    filter_sql := filter_sql || format(' and %I = any (%L::text[])', k, vals);
  end loop;

  -- 두 기간을 아우르는 month 범위 (스캔 최소화)
  span_sql := format(
    ' and month >= least(%L::date, %L::date) and month <= greatest(%L::date, %L::date)',
    p_p0_from, p_p1_from, p_p0_to, p_p1_to
  );

  -- 전역 order 총계 (weight/Δ 분모) — 필터만 적용, path 제외
  execute format(
    'select
       coalesce(sum(order_cnt) filter (where month >= %L::date and month <= %L::date), 0),
       coalesce(sum(order_cnt) filter (where month >= %L::date and month <= %L::date), 0)
     from mv_maint_rework_monthly
     where %s %s',
    p_p0_from, p_p0_to, p_p1_from, p_p1_to, filter_sql, span_sql
  ) into oc0, oc1;

  return query execute format(
    $q$
    with child as (
      select
        %I::text as gk,
        coalesce(sum(order_cnt)  filter (where month >= %L::date and month <= %L::date), 0)::bigint as oc0,
        coalesce(sum(rework_cnt) filter (where month >= %L::date and month <= %L::date), 0)::bigint as rc0,
        coalesce(sum(order_cnt)  filter (where month >= %L::date and month <= %L::date), 0)::bigint as oc1,
        coalesce(sum(rework_cnt) filter (where month >= %L::date and month <= %L::date), 0)::bigint as rc1
      from mv_maint_rework_monthly
      where %s and %s %s
      group by %I
    )
    select
      gk as group_key,
      %s::int as level,
      round( ( case when %s > 0 then rc1::numeric / %s else 0 end
             - case when %s > 0 then rc0::numeric / %s else 0 end ) * 100, 4) as delta,
      round( case when oc0 > 0 then rc0::numeric / oc0 * 100 else 0 end, 2) as rate_p0,
      round( case when oc1 > 0 then rc1::numeric / oc1 * 100 else 0 end, 2) as rate_p1,
      round( case when %s > 0 then oc0::numeric / %s else 0 end, 6) as weight_p0,
      round( case when %s > 0 then oc1::numeric / %s else 0 end, 6) as weight_p1,
      %L::boolean as has_children,
      oc0 as order_cnt_p0,
      oc1 as order_cnt_p1,
      rc0 as rework_cnt_p0,
      rc1 as rework_cnt_p1
    from child
    where gk is not null and (oc0 > 0 or oc1 > 0)
    order by delta desc
    $q$,
    child_dim,
    p_p0_from, p_p0_to,   -- oc0
    p_p0_from, p_p0_to,   -- rc0
    p_p1_from, p_p1_to,   -- oc1
    p_p1_from, p_p1_to,   -- rc1
    path_sql, filter_sql, span_sql,
    child_dim,
    child_lvl,
    oc1, oc1,             -- delta P1 term
    oc0, oc0,             -- delta P0 term
    oc0, oc0,             -- weight_p0
    oc1, oc1,             -- weight_p1
    not is_leaf
  );
end;
$function$
;

grant execute on function public.get_maint_rework_contribution(text[], jsonb, date, date, date, date)
  to service_role;

select 'get_maint_rework_contribution whitelist migration applied' as result;
