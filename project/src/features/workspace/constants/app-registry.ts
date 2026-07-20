'use client';

import type { ComponentType } from 'react';
import {
  Briefcase,
  CalendarDays,
  FilePenLine,
  GraduationCap,
  Handshake,
  Plane,
  Wrench,
} from 'lucide-react';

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
    color: 'bg-violet-500',
    tags: ['CRM', 'Sales'],
  },
  {
    id: 'myjobs',
    name: 'myJOBS',
    description: 'PSK Work Service Platform',
    href: 'https://myjobs.pskinc.com',
    external: true,
    icon: Briefcase,
    color: 'bg-purple-500',
    tags: ['PSK', 'Work Space'],
  },
  {
    id: 'myworks',
    name: 'myWORKS',
    description: 'Win-Win Cooperation Portal',
    href: 'https://myworks.pskinc.com',
    external: true,
    icon: Handshake,
    color: 'bg-indigo-500',
    tags: ['Business Partner', 'Work Request'],
  },
  {
    id: 'business-trips',
    name: 'Business Trips',
    description: 'Business Trip Management',
    href: '/workspace/business-trips',
    icon: Plane,
    color: 'bg-violet-600',
    tags: ['Travel', 'Schedule'],
  },
  {
    id: 'myservice',
    name: 'mySERVICE',
    description: 'Automated Writing System',
    href: 'http://mybot.pskinc.com:8502/',
    external: true,
    icon: FilePenLine,
    color: 'bg-purple-600',
    tags: ['Automation', 'AI'],
  },
  {
    id: 'mylevel',
    name: 'myLEVEL',
    description: 'Engineer Level, Education & Career Platform',
    href: '/workspace/mylevel',
    icon: GraduationCap,
    color: 'bg-indigo-600',
    tags: ['Career', 'Education'],
  },
  {
    id: 'mycip',
    name: 'myCIP',
    description: 'AMS CIP & Modify Item Management',
    href: '/workspace/mycip',
    icon: Wrench,
    color: 'bg-fuchsia-600',
    tags: ['AMS', 'CIP'],
  },
  // 새 워크스페이스 앱 추가 시 여기에만 추가하면 됩니다.
];

// 카드/네비 표시 순서 — 색상 그라데이션(낮은 색상코드 → 높은 색상코드).
// 인디고 → 바이올렛 → 퍼플 → 푸시아, 같은 계열 안에서는 명도 500 → 600 순.
const COLOR_GRADIENT_ORDER = [
  'bg-indigo-500',
  'bg-indigo-600',
  'bg-violet-500',
  'bg-violet-600',
  'bg-purple-500',
  'bg-purple-600',
  'bg-fuchsia-600',
];

export const WORKSPACE_APPS_SORTED: WorkspaceApp[] = [...WORKSPACE_APPS].sort(
  (a, b) => COLOR_GRADIENT_ORDER.indexOf(a.color) - COLOR_GRADIENT_ORDER.indexOf(b.color),
);
