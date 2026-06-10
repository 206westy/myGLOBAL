import { NextResponse } from 'next/server';
import { listCountries } from '@/features/branch/server/branches';

// BFF: branch 폼의 country_code Select 옵션 진입점.

export async function GET() {
  try {
    return NextResponse.json(await listCountries());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '국가 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
