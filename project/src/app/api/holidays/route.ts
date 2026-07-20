import { NextResponse } from 'next/server';
import { getHolidayCalendar } from '@/features/holidays/server/holidays';

// BFF: 머지된 캘린더 응답 (?country=KR&year=2026)

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const country = url.searchParams.get('country');
    const yearStr = url.searchParams.get('year');
    if (!country) {
      return NextResponse.json({ error: 'country 파라미터가 필요합니다' }, { status: 400 });
    }
    const year = yearStr ? Number(yearStr) : new Date().getUTCFullYear();
    if (!Number.isFinite(year) || year < 1900 || year > 2200) {
      return NextResponse.json({ error: 'year 가 유효하지 않습니다' }, { status: 400 });
    }
    return NextResponse.json(await getHolidayCalendar(country.toUpperCase(), year));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '휴일 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
