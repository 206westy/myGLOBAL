import type { Holiday, HolidayOverride } from './types';

// 라이브러리 결과 + DB 오버라이드 → 최종 휴일 리스트.
// 우선순위:
//   remove > modify > add (같은 날짜에 동시 존재할 수 없도록 unique index 로 보장됨)
//   라이브러리 항목과 충돌 시 오버라이드가 항상 이김.

export function mergeHolidays(
  baseline: Holiday[],
  overrides: HolidayOverride[],
): Holiday[] {
  const byDate = new Map<string, HolidayOverride>();
  for (const o of overrides) byDate.set(o.date, o);

  const result: Holiday[] = [];

  for (const b of baseline) {
    const o = byDate.get(b.date);
    if (!o) {
      result.push(b);
      continue;
    }
    if (o.action === 'remove') continue;
    if (o.action === 'modify') {
      result.push({
        ...b,
        name: o.name,
        type: o.type,
        source: 'manual',
        override_id: o.id,
        reason: o.reason,
      });
    }
    // 'add' 인데 같은 날짜에 라이브러리 항목이 있다면 add 를 modify 처럼 적용
    if (o.action === 'add') {
      result.push({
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
  }

  // 라이브러리에 없는 날짜의 'add' 오버라이드를 추가
  const baselineDates = new Set(baseline.map((b) => b.date));
  for (const o of overrides) {
    if (o.action !== 'add') continue;
    if (baselineDates.has(o.date)) continue;
    result.push({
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

  return result.sort((a, b) => a.date.localeCompare(b.date));
}
