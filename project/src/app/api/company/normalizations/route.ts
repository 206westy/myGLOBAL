import { NextResponse } from 'next/server';
import { upsertCompanyNormalization } from '@/features/company/server/companies';
import type { CompanyNormalizationInput } from '@/features/company/lib/types';

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as CompanyNormalizationInput;
    if (!input.raw_name) {
      return NextResponse.json({ error: 'raw_name 이 필요합니다' }, { status: 400 });
    }
    if (!input.normalized_name) {
      return NextResponse.json({ error: 'normalized_name 이 필요합니다' }, { status: 400 });
    }
    return NextResponse.json(await upsertCompanyNormalization(input), { status: 200 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '회사 매핑 저장 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
