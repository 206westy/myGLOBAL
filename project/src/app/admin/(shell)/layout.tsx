'use client';

import { AdminShell } from '@/features/admin/components/admin-shell';
import { FloatingAiChatButton } from '@/features/aichat/components/floating-aichat-button';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell>
      {children}
      <FloatingAiChatButton />
    </AdminShell>
  );
}
