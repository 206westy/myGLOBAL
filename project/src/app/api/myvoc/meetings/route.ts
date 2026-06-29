import { NextResponse } from 'next/server';
import { listMeetings, insertMeeting } from '@/features/myvoc/server/meetings';
import type { VocMeetingCreate } from '@/features/myvoc/lib/types';

// BFF: voc 미팅 목록/생성 진입점. 검증·직렬화만, 로직은 server 모듈이 소유.

// Supabase/PostgREST 에러는 Error 인스턴스가 아닌 plain object({message,code,...})라
// e instanceof Error 만으로는 원인이 가려진다. message 프로퍼티를 직접 끌어낸다.
function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    return String((e as { message: unknown }).message);
  }
  return fallback;
}

export async function GET() {
  try {
    return NextResponse.json(await listMeetings());
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '미팅 목록 조회 실패') }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as VocMeetingCreate;
    return NextResponse.json(await insertMeeting(input), { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: errorMessage(e, '미팅 생성 실패') }, { status: 500 });
  }
}
