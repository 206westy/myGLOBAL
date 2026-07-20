import { NextResponse } from 'next/server';
import { resetImportData } from '@/features/import/server/reset';

// BFF: D0 임포트 데이터 초기화 진입점. 파괴적이므로 POST 만 허용.
export async function POST() {
  try {
    return NextResponse.json(await resetImportData());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '데이터 초기화 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
