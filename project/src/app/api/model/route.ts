import { NextResponse } from 'next/server';
import { listModelRows } from '@/features/model/server/models';

export async function GET() {
  try {
    return NextResponse.json(await listModelRows());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '모델 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
