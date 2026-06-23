import type {
  Holiday,
  HolidayGoogleImport,
  HolidayOverride,
} from './types';

// 3-source 머지: library(베이스라인) → google import → manual override
// 우선순위 (높음 → 낮음):
//   1. manual override (remove / modify / add)
//   2. google import
//   3. library
// 같은 날짜에 manual override 가 있으면 google/library 를 덮어쓴다.

export function mergeHolidays(
  baseline: Holiday[],
  googleImports: HolidayGoogleImport[],
  overrides: HolidayOverride[],
): Holiday[] {
  // date → Holiday 맵에 우선순위 낮은 순서대로 쌓는다.
  const byDate = new Map<string, Holiday>();

  // 1) library 베이스라인 (가장 낮은 우선순위)
  for (const b of baseline) {
    byDate.set(b.date, b);
  }

  // 2) google 임포트로 덮어씀
  for (const g of googleImports) {
    byDate.set(g.date, {
      country_code: g.country_code,
      region_code: null,
      date: g.date,
      name: g.name,
      type: g.type,
      source: 'google',
    });
  }

  // 3) manual override 적용 (가장 높은 우선순위)
  for (const o of overrides) {
    if (o.action === 'remove') {
      byDate.delete(o.date);
      continue;
    }
    // add / modify 모두 동일하게 덮어쓴다 (semantics 차이는 admin 의도만 다를 뿐).
    byDate.set(o.date, {
      country_code: o.country_code,
      region_code: o.region_code,
      date: o.date,
      name: o.name,
      type: o.type,
      source: 'manual',
      override_id: o.id,
      reason: o.reason,
    });
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}
