import { NextResponse } from 'next/server';
import {
  patchHolidayOverride,
  removeHolidayOverride,
} from '@/features/holidays/server/holidays';
import type { HolidayOverrideInput } from '@/features/holidays/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const input = (await request.json()) as Partial<HolidayOverrideInput>;
    return NextResponse.json(await patchHolidayOverride(id, input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '오버라이드 수정 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await removeHolidayOverride(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '오버라이드 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
