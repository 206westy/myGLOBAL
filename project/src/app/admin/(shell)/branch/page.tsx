'use client';

import { Building2 } from 'lucide-react';
import { PlaceholderPanel } from '@/features/admin/components/placeholder-panel';

export default function AdminBranchPage() {
  return (
    <PlaceholderPanel
      title="Branch 관리"
      description="지사/사업부 마스터 데이터 관리. 조직 구조, 책임자, 관할 모델 등을 관리합니다."
      icon={Building2}
    />
  );
}
