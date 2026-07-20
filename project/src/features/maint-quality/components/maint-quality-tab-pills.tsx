'use client';

import {
  BarChart3,
  GitBranchPlus,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
  Grid3X3,
  Table,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MQ_TABS, useMaintQualityTab, type MaintQualityTab } from '../hooks/use-maint-quality-tab';

// 대시보드 헤더(content-header)의 DashboardHeaderBar 탭 자리에 렌더되는
// Maint Quality 상세 탭 — 기존 DETAIL_TABS 버튼과 동일한 스타일(rounded-lg + 아이콘).

const TAB_ICONS: Record<MaintQualityTab, React.ComponentType<{ className?: string }>> = {
  overview: BarChart3,
  detail:   GitBranchPlus,
  explorer: SlidersHorizontal,
  drivers:  TrendingUp,
  chronic:  Wrench,
  heatmap:  Grid3X3,
  raw:      Table,
};

export function MaintQualityDetailTabs() {
  const { activeTab, setTab } = useMaintQualityTab();

  return (
    <div className="flex items-center gap-0.5">
      {MQ_TABS.map((t) => {
        const Icon = TAB_ICONS[t.value];
        const isActive = activeTab === t.value;
        return (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-2 text-[0.8rem] font-medium transition-colors duration-150',
              isActive
                ? 'bg-surface-container-low text-foreground font-semibold'
                : 'text-muted-foreground hover:bg-surface-container-low/60 hover:text-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
