import { NextResponse } from 'next/server';
import { getReworkAgg } from '@/features/maint-quality/server/rework';
import { errorMessage } from '@/features/maint-quality/server/error';
import type { AggRequest } from '@/features/maint-quality/lib/types';

// BFF: maint rework 집계 시계열/그룹 조회. 로직은 server 모듈이 소유.

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AggRequest;
    return NextResponse.json(await getReworkAgg(body));
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '리워크 집계 조회 실패') }, { status: 500 });
  }
}
