import { NextResponse } from 'next/server';
import { listPersonnel, insertPersonnel } from '@/features/worker/server/personnel';
import type { PersonnelInput } from '@/features/worker/lib/types';

// BFF: 인원(personnel) 목록/생성 진입점.

export async function GET() {
  try {
    return NextResponse.json(await listPersonnel());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '인원 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as PersonnelInput;
    return NextResponse.json(await insertPersonnel(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '인원 생성 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
