'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchHolidayCalendar } from '@/features/holidays/api';

const STALE_5M = 5 * 60_000;

/** 개요 캘린더용 — 국가·연도별 공휴일 목록 */
export function useHolidayCalendar(country: string, year: number) {
  return useQuery({
    queryKey: ['holiday-calendar', country, year],
    queryFn: () => fetchHolidayCalendar(country, year),
    staleTime: STALE_5M,
  });
}
