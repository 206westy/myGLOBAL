import type {
  Holiday,
  HolidayGoogleImport,
  HolidayOverride,
} from './types';

// 2-source 머지: google import → manual override
// 우선순위 (높음 → 낮음):
//   1. manual override (remove / modify / add)
//   2. google import (sync 스크립트가 SQL 로 적재)
// 같은 날짜에 override 가 있으면 google 을 덮어쓴다.

export function mergeHolidays(
  googleImports: HolidayGoogleImport[],
  overrides: HolidayOverride[],
): Holiday[] {
  const byDate = new Map<string, Holiday>();

  // 1) google 임포트 (베이스)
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

  // 2) manual override (강함)
  for (const o of overrides) {
    if (o.action === 'remove') {
      byDate.delete(o.date);
      continue;
    }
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
