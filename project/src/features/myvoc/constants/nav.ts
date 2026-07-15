'use client';

import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  PlusCircle,
  BarChart2,
} from 'lucide-react';

export interface VocNavLink {
  kind: 'link';
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
}

export interface VocNavGroup {
  kind: 'group';
  label: string;
  icon: ComponentType<{ className?: string }>;
  basePath: string;
  children: { href: string; label: string }[];
}

export type VocNavItem = VocNavLink | VocNavGroup;

export const VOC_NAV_ITEMS: VocNavItem[] = [
  { kind: 'link', href: '/workspace/myvoc',              label: '개요',      icon: LayoutDashboard, exact: true },
  { kind: 'link', href: '/workspace/myvoc/meetings/new', label: '미팅 등록', icon: PlusCircle,      exact: true },
  {
    kind: 'group',
    label: '미팅 목록',
    icon: CalendarDays,
    basePath: '/workspace/myvoc/meetings',
    children: [
      { href: '/workspace/myvoc/meetings?tab=upcoming',  label: '예정' },
      { href: '/workspace/myvoc/meetings?tab=completed', label: '완료' },
      { href: '/workspace/myvoc/meetings?tab=all',       label: '전체' },
    ],
  },
  { kind: 'link', href: '/workspace/myvoc/analytics', label: '분석', icon: BarChart2, exact: true },
];

export function findVocNavItem(pathname: string): VocNavLink | undefined {
  for (const item of VOC_NAV_ITEMS) {
    if (item.kind !== 'link') continue;
    if (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/')) {
      return item;
    }
  }
  return undefined;
}
