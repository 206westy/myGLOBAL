import { NextResponse } from 'next/server';
import { upsertModelSeries } from '@/features/model/server/models';
import type { ModelSeriesInput } from '@/features/model/lib/types';

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as ModelSeriesInput;
    if (!input.model_name) {
      return NextResponse.json({ error: 'model_name 이 필요합니다' }, { status: 400 });
    }
    if (!input.series) {
      return NextResponse.json({ error: 'series 가 필요합니다' }, { status: 400 });
    }
    return NextResponse.json(await upsertModelSeries(input), { status: 200 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '시리즈 저장 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
