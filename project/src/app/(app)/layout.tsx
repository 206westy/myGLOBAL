'use client';

import { DashboardShell } from '@/features/dashboard/components/layout/dashboard-shell';
import { FloatingAiChatButton } from '@/features/aichat/components/floating-aichat-button';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell>
      {children}
      <FloatingAiChatButton />
    </DashboardShell>
  );
}
