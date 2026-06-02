'use client';

import type { ComponentType } from 'react';
import { CalendarDays } from 'lucide-react';

export interface WorkspaceApp {
  id: string;
  name: string;
  description: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  /** tailwind bg-* class for accent color */
  color: string;
  tags?: string[];
}

export const WORKSPACE_APPS: WorkspaceApp[] = [
  {
    id: 'myvoc',
    name: 'myVOC',
    description: '고객 미팅 관리 플랫폼',
    href: '/workspace/myvoc',
    icon: CalendarDays,
    color: 'bg-indigo-500',
    tags: ['CRM', '영업'],
  },
  // 새 워크스페이스 앱 추가 시 여기에만 추가하면 됩니다.
];
