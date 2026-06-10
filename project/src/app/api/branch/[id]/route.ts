import { NextResponse } from 'next/server';
import { patchBranch, removeBranch } from '@/features/branch/server/branches';
import type { BranchInput } from '@/features/branch/lib/types';

// BFF: 단일 branch 수정/삭제 진입점.

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const input = (await request.json()) as Partial<BranchInput>;
    return NextResponse.json(await patchBranch(id, input));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '브랜치 수정 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    await removeBranch(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '브랜치 삭제 실패';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
