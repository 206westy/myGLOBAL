import { NextResponse } from 'next/server';
import { getChronicEquipment } from '@/features/maint-quality/server/rework';
import { errorMessage } from '@/features/maint-quality/server/error';
import type { AggRequest } from '@/features/maint-quality/lib/types';

// BFF: 만성(반복) 리워크 설비 랭킹.

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Omit<AggRequest, 'bucket' | 'groupBy'> & { limit?: number };
    return NextResponse.json(await getChronicEquipment(body));
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '만성설비 조회 실패') }, { status: 500 });
  }
}
