'use client';

import { create } from 'zustand';

// Maint Quality 상세 탭 상태 — 페이지 내부가 아니라 대시보드 헤더(top-nav)의
// pill 버튼이 이 스토어를 조작한다 (workload 페이지처럼 페이지 셸 없이 컨텐츠만).

export type MaintQualityTab =
  | 'overview'
  | 'detail'
  | 'explorer'
  | 'drivers'
  | 'chronic'
  | 'heatmap'
  | 'raw';

export const MQ_TABS: { value: MaintQualityTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'detail',   label: 'Breakdown' },
  { value: 'explorer', label: 'Explorer' },
  { value: 'drivers',  label: 'Drivers'  },
  { value: 'chronic',  label: 'Chronic'  },
  { value: 'heatmap',  label: 'Heatmap'  },
  { value: 'raw',      label: 'Raw Data' },
];

interface MaintQualityTabState {
  activeTab: MaintQualityTab;
  setTab: (t: MaintQualityTab) => void;
}

export const useMaintQualityTab = create<MaintQualityTabState>((set) => ({
  activeTab: 'overview',
  setTab: (t) => set({ activeTab: t }),
}));
