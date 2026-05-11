import type { ComponentType } from 'react';
import { Upload, FileJson, Users, Building2, Building, Boxes, Sparkles } from 'lucide-react';

export interface AdminNavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  description: string;
}

export interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    title: '데이터 임포트',
    items: [
      {
        href: '/admin/import',
        label: 'CSV Import',
        icon: Upload,
        description: 'SAP 트랜잭션 CSV 일괄 등록',
      },
      {
        href: '/admin/ccb-import',
        label: 'CCB Import',
        icon: FileJson,
        description: 'CCB 문서 JSONL 일괄 등록',
      },
    ],
  },
  {
    title: '마스터',
    items: [
      {
        href: '/admin/worker',
        label: 'Worker',
        icon: Users,
        description: '엔지니어/기술자 마스터',
      },
      {
        href: '/admin/branch',
        label: 'Branch',
        icon: Building2,
        description: '지사/사업부 마스터',
      },
      {
        href: '/admin/company',
        label: 'Company',
        icon: Building,
        description: '회사/법인 마스터',
      },
      {
        href: '/admin/model',
        label: 'Model',
        icon: Boxes,
        description: '제품 모델 마스터',
      },
    ],
  },
  {
    title: '도구',
    items: [
      {
        href: '/admin/ai-tools',
        label: 'AI Tools',
        icon: Sparkles,
        description: 'AI 추천 재생성',
      },
    ],
  },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_SECTIONS.flatMap((s) => s.items);

export function findAdminNavItem(pathname: string): AdminNavItem | undefined {
  return ADMIN_NAV_ITEMS.find((item) => pathname === item.href);
}
