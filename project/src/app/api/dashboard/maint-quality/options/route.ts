import { NextResponse } from 'next/server';
import { getFilterOptions } from '@/features/maint-quality/server/rework';
import { errorMessage } from '@/features/maint-quality/server/error';
import type { AggRequest } from '@/features/maint-quality/lib/types';

// BFF: 필터 옵션(디멘전별 실존 코드 + 룩업 명칭 + 건수).
// POST body 의 활성 필터/기간을 반영해 캐스케이드 옵션을 반환한다.

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Omit<AggRequest, 'bucket' | 'groupBy'>;
    return NextResponse.json(await getFilterOptions(body));
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '필터 옵션 조회 실패') }, { status: 500 });
  }
}

// 하위호환: 필터 없는 GET 도 허용
export async function GET() {
  try {
    return NextResponse.json(await getFilterOptions());
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '필터 옵션 조회 실패') }, { status: 500 });
  }
}
