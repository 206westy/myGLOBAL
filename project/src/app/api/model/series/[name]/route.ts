import { NextResponse } from 'next/server';
import { removeModelSeries } from '@/features/model/server/models';

type Ctx = { params: Promise<{ name: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { name } = await params;
    await removeModelSeries(decodeURIComponent(name));
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '시리즈 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
