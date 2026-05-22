'use client';

import { Building } from 'lucide-react';
import { PlaceholderPanel } from '@/features/admin/components/placeholder-panel';

export default function AdminCompanyPage() {
  return (
    <PlaceholderPanel
      title="Company 관리"
      description="회사/법인 마스터 데이터 관리. 회사 코드, 명칭, 소속 국가 등을 관리합니다."
      icon={Building}
    />
  );
}
