import { NextResponse } from 'next/server';
import { listOrders } from '@/features/maint-quality/server/rework';
import { errorMessage } from '@/features/maint-quality/server/error';
import type { OrdersRequest } from '@/features/maint-quality/lib/types';

// BFF: Raw Data 탭 — 필터 반영된 maint order 목록(페이지네이션).

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as OrdersRequest;
    return NextResponse.json(await listOrders(body));
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '오더 목록 조회 실패') }, { status: 500 });
  }
}
