'use client';

import { redirect } from 'next/navigation';

// /workspace/meetings → /workspace/myvoc/meetings 로 이동됨
export default function WorkspaceMeetingsRedirectPage() {
  redirect('/workspace/myvoc/meetings');
}
