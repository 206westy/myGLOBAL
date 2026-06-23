import Holidays from 'date-holidays';
import type { Holiday, HolidayType } from './types';

// date-holidays 라이브러리 wrapper.
// 서버/클라이언트 어디서나 호출 가능 (순수 JS, DOM 의존 없음).

const DEFAULT_TYPES: HolidayType[] = ['public', 'bank', 'observance', 'school', 'optional'];

export function listLibraryCountries(): { code: string; name: string }[] {
  const hd = new Holidays();
  const all = hd.getCountries('en');
  return Object.entries(all).map(([code, name]) => ({ code, name }));
}

// 'YYYY-MM-DD hh:mm:ss [-zz:zz]' → 'YYYY-MM-DD'
function extractDate(s: string): string {
  return s.slice(0, 10);
}

export function computeLibraryHolidays(country: string, year: number): Holiday[] {
  const hd = new Holidays(country, { types: DEFAULT_TYPES });
  const items = hd.getHolidays(year, 'en') ?? [];
  return items.map((h) => ({
    country_code: country,
    region_code: null,
    date: extractDate(h.date),
    name: h.name,
    type: (h.type as HolidayType) ?? 'public',
    source: 'library' as const,
  }));
}
