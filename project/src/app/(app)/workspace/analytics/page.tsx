'use client';

import { redirect } from 'next/navigation';

// /workspace/analytics → /workspace/myvoc/analytics 로 이동됨
export default function WorkspaceAnalyticsRedirectPage() {
  redirect('/workspace/myvoc/analytics');
}
