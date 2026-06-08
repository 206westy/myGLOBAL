import { NextResponse } from 'next/server';
import {
  getMeeting,
  patchMeeting,
  removeMeeting,
} from '@/features/myvoc/server/meetings';
import type { VocMeetingUpdate } from '@/features/myvoc/lib/types';

// BFF: 단일 미팅 조회/수정/삭제 진입점.

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    return NextResponse.json(await getMeeting(id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '미팅 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const input = (await request.json()) as VocMeetingUpdate;
    return NextResponse.json(await patchMeeting(id, input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '미팅 수정 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await removeMeeting(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '미팅 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
