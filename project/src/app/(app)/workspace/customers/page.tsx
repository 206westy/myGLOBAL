'use client';

import { redirect } from 'next/navigation';

// /workspace/customers → /workspace/myvoc/customers 로 이동됨
export default function WorkspaceCustomersRedirectPage() {
  redirect('/workspace/myvoc/customers');
}
