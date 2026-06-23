import { NextResponse } from 'next/server';
import {
  insertHolidayCountry,
  listHolidayCountries,
} from '@/features/holidays/server/holidays';
import type { HolidayCountryInput } from '@/features/holidays/lib/types';

export async function GET() {
  try {
    return NextResponse.json(await listHolidayCountries());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '국가 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as HolidayCountryInput;
    return NextResponse.json(await insertHolidayCountry(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '국가 등록 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
