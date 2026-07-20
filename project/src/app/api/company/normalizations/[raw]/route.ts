import { NextResponse } from 'next/server';
import { removeCompanyNormalization } from '@/features/company/server/companies';

type Ctx = { params: Promise<{ raw: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { raw } = await params;
    await removeCompanyNormalization(decodeURIComponent(raw));
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '회사 매핑 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
