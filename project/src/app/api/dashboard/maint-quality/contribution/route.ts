import { NextResponse } from 'next/server';
import { getReworkContribution } from '@/features/maint-quality/server/rework';
import { errorMessage } from '@/features/maint-quality/server/error';
import type { ContributionRequest } from '@/features/maint-quality/lib/types';

// BFF: maint rework 기여도 분해(Detail 탭). 로직은 server 모듈이 소유.

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ContributionRequest;
    return NextResponse.json(await getReworkContribution(body));
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '리워크 기여도 조회 실패') }, { status: 500 });
  }
}
