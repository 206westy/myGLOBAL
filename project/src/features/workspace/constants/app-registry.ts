'use client';

import type { ComponentType } from 'react';
import { Briefcase, CalendarDays, Handshake, Plane } from 'lucide-react';

export interface WorkspaceApp {
  id: string;
  name: string;
  description: string;
  href: string;
  /** true 이면 외부 URL — 새 탭에서 열림, Next router 사용 안 함 */
  external?: boolean;
  icon: ComponentType<{ className?: string }>;
  /** tailwind bg-* class for accent color */
  color: string;
  tags?: string[];
}

export const WORKSPACE_APPS: WorkspaceApp[] = [
  {
    id: 'myvoc',
    name: 'myVOC',
    description: 'Customer Meeting Management Platform',
    href: '/workspace/myvoc',
    icon: CalendarDays,
    color: 'bg-indigo-500',
    tags: ['CRM', 'Sales'],
  },
  {
    id: 'myjobs',
    name: 'myJOBS',
    description: 'PSK Work Service Platform',
    href: 'https://myjobs.pskinc.com',
    external: true,
    icon: Briefcase,
    color: 'bg-violet-500',
    tags: ['PSK', 'Work Space'],
  },
  {
    id: 'myworks',
    name: 'myWORKS',
    description: 'Win-Win Cooperation Portal',
    href: 'https://myworks.pskinc.com',
    external: true,
    icon: Handshake,
    color: 'bg-emerald-500',
    tags: ['Business Partner', 'Work Request'],
  },
  {
    id: 'business-trips',
    name: 'Business Trips',
    description: 'Business Trip Management',
    href: '/workspace/business-trips',
    icon: Plane,
    color: 'bg-sky-500',
    tags: ['Travel', 'Schedule'],
  },
  // 새 워크스페이스 앱 추가 시 여기에만 추가하면 됩니다.
];

// 카드/네비 표시용 — 이름 기준 정렬 (대소문자 무시).
export const WORKSPACE_APPS_SORTED: WorkspaceApp[] = [...WORKSPACE_APPS].sort(
  (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
);
