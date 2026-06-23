import { NextResponse } from 'next/server';
import { insertHolidayOverride } from '@/features/holidays/server/holidays';
import type { HolidayOverrideInput } from '@/features/holidays/lib/types';

// 단순 등록 진입점. 목록 조회는 /api/holidays?country=...&year=... 가 함께 반환한다.

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as HolidayOverrideInput;
    return NextResponse.json(await insertHolidayOverride(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '오버라이드 등록 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
