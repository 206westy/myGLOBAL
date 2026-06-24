import { NextResponse } from 'next/server';
import { listCompanyRows } from '@/features/company/server/companies';

// BFF: company 페이지 진입점. lu_personnel distinct(company) + 정규화 매핑 + 인원 수.

export async function GET() {
  try {
    return NextResponse.json(await listCompanyRows());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '회사 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
