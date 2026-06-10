import { NextResponse } from 'next/server';
import { patchPersonnel, removePersonnel } from '@/features/worker/server/personnel';
import type { PersonnelInput } from '@/features/worker/lib/types';

// BFF: 단일 인원 수정/삭제 진입점. personnel id 는 숫자.

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const input = (await request.json()) as Partial<PersonnelInput>;
    return NextResponse.json(await patchPersonnel(Number(id), input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '인원 수정 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await removePersonnel(Number(id));
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '인원 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
