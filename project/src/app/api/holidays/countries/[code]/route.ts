import { NextResponse } from 'next/server';
import {
  patchHolidayCountry,
  removeHolidayCountry,
} from '@/features/holidays/server/holidays';
import type { HolidayCountryInput } from '@/features/holidays/lib/types';

type Ctx = { params: Promise<{ code: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const { code } = await params;
    const input = (await request.json()) as Partial<HolidayCountryInput>;
    return NextResponse.json(await patchHolidayCountry(code, input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '국가 수정 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { code } = await params;
    await removeHolidayCountry(code);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '국가 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
