import { NextResponse } from 'next/server';
import {
  listBranchOptions,
  listBusinessTypes,
  listLuPersonnel,
  listModelSeriesOptions,
} from '@/features/worker/server/personnel';

// BFF: 인원 폼 옵션 진입점. ?kind=branches|business_types|lu_personnel|model_series

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get('kind');
  try {
    switch (kind) {
      case 'branches':
        return NextResponse.json(await listBranchOptions());
      case 'business_types':
        return NextResponse.json(await listBusinessTypes());
      case 'lu_personnel':
        return NextResponse.json(await listLuPersonnel());
      case 'model_series':
        return NextResponse.json(await listModelSeriesOptions());
      default:
        return NextResponse.json(
          { error: `알 수 없는 kind: ${kind}` },
          { status: 400 },
        );
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : '옵션 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
