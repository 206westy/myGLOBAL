'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useMaintQualityTab } from '../hooks/use-maint-quality-tab';
import { GlobalFilterBar } from './global-filter-bar';
import { OverviewTab } from './overview-tab';
import { DetailTab } from './detail-tab';
import { ExplorerTab } from './explorer-tab';
import { DriversTab } from './drivers-tab';
import { ChronicTab } from './chronic-tab';
import { HeatmapTab } from './heatmap-tab';
import { RawDataTab } from './raw-data-tab';

// Maint Quality: maint order(ZCS1) 리워크율 분석.
// workload 페이지와 동일하게 페이지 자체 제목/탭 셸 없이 컨텐츠만 렌더 —
// 상세 탭 전환은 대시보드 헤더(top-nav)의 pill 버튼이 담당한다.

export function MaintQualityPage() {
  const activeTab = useMaintQualityTab((s) => s.activeTab);

  // Explorer 는 workload 페이지처럼 풀블리드(팔레트 사이드바 + 그리드)
  if (activeTab === 'explorer') {
    return <ExplorerTab />;
  }

  return (
    <div className="space-y-4 p-6">
      <GlobalFilterBar />

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {activeTab === 'overview' && <OverviewTab />}
          {activeTab === 'detail' && <DetailTab />}
          {activeTab === 'drivers' && <DriversTab />}
          {activeTab === 'chronic' && <ChronicTab />}
          {activeTab === 'heatmap' && <HeatmapTab />}
          {activeTab === 'raw' && <RawDataTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
