'use client';

import { Users } from 'lucide-react';
import { PlaceholderPanel } from '@/features/admin/components/placeholder-panel';

export default function AdminWorkerPage() {
  return (
    <PlaceholderPanel
      title="Worker 관리"
      description="엔지니어/기술자 마스터 데이터 관리. 사번, 소속, 자격, 활동 이력 등을 관리합니다."
      icon={Users}
    />
  );
}
