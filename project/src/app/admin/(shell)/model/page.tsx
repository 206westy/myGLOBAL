'use client';

import { Boxes } from 'lucide-react';
import { PlaceholderPanel } from '@/features/admin/components/placeholder-panel';

export default function AdminModelPage() {
  return (
    <PlaceholderPanel
      title="Model 관리"
      description="제품 모델 마스터 데이터 관리. 모델 코드, 명칭, 플랫폼/세그먼트 매핑 등을 관리합니다."
      icon={Boxes}
    />
  );
}
