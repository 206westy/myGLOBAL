import { NextResponse } from 'next/server';
import { listImportLogs } from '@/features/import/server/logs';

// BFF: 임포트 이력 진입점.

export async function GET() {
  try {
    return NextResponse.json(await listImportLogs(20));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '임포트 이력 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
