'use client';

import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  PlusCircle,
  BarChart2,
  Building2,
} from 'lucide-react';

export interface VocNavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export const VOC_NAV_ITEMS: VocNavItem[] = [
  { href: '/workspace',              label: '개요',      icon: LayoutDashboard },
  { href: '/workspace/meetings',     label: '미팅 목록', icon: CalendarDays },
  { href: '/workspace/meetings/new', label: '미팅 등록', icon: PlusCircle },
  { href: '/workspace/analytics',    label: '분석',      icon: BarChart2 },
  { href: '/workspace/customers',    label: '고객사',    icon: Building2 },
];

export function findVocNavItem(pathname: string): VocNavItem | undefined {
  // exact match or prefix (for nested routes)
  return (
    VOC_NAV_ITEMS.find((item) => pathname === item.href) ??
    VOC_NAV_ITEMS.find(
      (item) => item.href !== '/workspace' && pathname.startsWith(item.href),
    )
  );
}
