import { NextResponse } from 'next/server';
import { listLookupCountries } from '@/features/holidays/server/holidays';

// BFF: holiday country picker 가 사용하는 lu_countries 룩업.

export async function GET() {
  try {
    return NextResponse.json(await listLookupCountries());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '국가 룩업 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
