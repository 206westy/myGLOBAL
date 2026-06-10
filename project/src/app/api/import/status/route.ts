import { NextResponse } from 'next/server';
import { getImportStatusData } from '@/features/import/server/logs';

// BFF: 임포트 상태 진입점. ?prevMonth=YYYYMM&since=ISO

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const prevMonth = sp.get('prevMonth') ?? '';
  const since = sp.get('since') ?? '';
  try {
    return NextResponse.json(await getImportStatusData(prevMonth, since));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '임포트 상태 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
