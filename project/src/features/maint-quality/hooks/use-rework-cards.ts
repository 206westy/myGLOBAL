'use client';

import { createChartCardsStore, filtersToRecord } from '@/components/chart-kit/create-chart-cards-store';
import { type DimensionKey, type MetricKey } from '../lib/types';

// Explorer 탭 차트 카드 상태 — 공용 chart-kit 스토어 팩토리 사용.

export const useReworkCards = createChartCardsStore<MetricKey, DimensionKey>({
  idPrefix: 'mq-card',
  defaultMetrics: ['rework_rate', 'rework_cnt'],
});

export { filtersToRecord };
