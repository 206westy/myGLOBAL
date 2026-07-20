import { NextResponse } from 'next/server';
import { listBranches, insertBranch } from '@/features/branch/server/branches';
import type { BranchInput } from '@/features/branch/lib/types';

// BFF: branch 목록/생성 진입점.

export async function GET() {
  try {
    return NextResponse.json(await listBranches());
  } catch (e) {
    const msg = e instanceof Error ? e.message : '브랜치 목록 조회 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as BranchInput;
    return NextResponse.json(await insertBranch(input), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '브랜치 생성 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
