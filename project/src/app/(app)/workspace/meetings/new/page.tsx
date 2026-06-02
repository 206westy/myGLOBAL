'use client';

import { redirect } from 'next/navigation';

// /workspace/meetings/new → /workspace/myvoc/meetings/new 로 이동됨
export default function WorkspaceNewMeetingRedirectPage() {
  redirect('/workspace/myvoc/meetings/new');
}
