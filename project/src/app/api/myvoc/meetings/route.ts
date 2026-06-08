import { NextResponse } from 'next/server';
import { listMeetings, insertMeeting } from '@/features/myvoc/server/meetings';
import type { VocMeetingCreate } from '@/features/myvoc/lib/types';

// BFF: voc 미팅 목록/생성 진입점. 검증·직렬화만, 로직은 server 모듈이 소유.

export async function GET() {
  try {
    return NextResponse.json(await listMeetings());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '미팅 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as VocMeetingCreate;
    return NextResponse.json(await insertMeeting(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '미팅 생성 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
