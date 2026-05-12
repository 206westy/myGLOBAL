'use client';

import { create } from 'zustand';
import {
  type ChartCardConfig,
  type ChartCardLayout,
  type DimensionKey,
  type FilterValue,
  type MetricKey,
} from '../lib/types';

interface ChartCardsState {
  cards: ChartCardConfig[];
  addCard:    () => void;
  removeCard: (id: string) => void;

  toggleMetric: (cardId: string, metric: MetricKey) => void;
  removeMetric: (cardId: string, metric: MetricKey) => void;

  addFilter:    (cardId: string, dimension: DimensionKey) => void;
  removeFilter: (cardId: string, dimension: DimensionKey) => void;
  setFilterValues: (cardId: string, dimension: DimensionKey, values: string[]) => void;

  setBrushRange: (cardId: string, range: [number, number]) => void;

  // 그리드 레이아웃 갱신 (react-grid-layout onLayoutChange 핸들러용)
  setLayouts: (layouts: { id: string; layout: ChartCardLayout }[]) => void;
}

let idCounter = 1;
const nextId = () => `card-${idCounter++}`;

// 그리드: 12 cols, 카드 기본 가로 12 (full row), 세로 14 rows.
const DEFAULT_W = 12;
const DEFAULT_H = 14;

const defaultCard = (existing: ChartCardConfig[] = []): ChartCardConfig => {
  // 기존 카드들 아래에 쌓이도록 y 계산
  const maxY = existing.reduce(
    (acc, c) => Math.max(acc, c.layout.y + c.layout.h),
    0,
  );
  return {
    id:         nextId(),
    metrics:    ['workload', 'volume'],
    filters:    [],
    brushRange: [0, 100],
    layout:     { x: 0, y: maxY, w: DEFAULT_W, h: DEFAULT_H },
  };
};

export const useChartCards = create<ChartCardsState>((set) => ({
  cards: [defaultCard()],

  addCard: () =>
    set((s) => ({ cards: [...s.cards, defaultCard(s.cards)] })),

  removeCard: (id) =>
    set((s) => ({ cards: s.cards.filter((c) => c.id !== id) })),

  toggleMetric: (cardId, metric) =>
    set((s) => ({
      cards: s.cards.map((c) =>
        c.id === cardId
          ? { ...c, metrics: c.metrics.includes(metric) ? c.metrics.filter((m) => m !== metric) : [...c.metrics, metric] }
          : c
      ),
    })),

  removeMetric: (cardId, metric) =>
    set((s) => ({
      cards: s.cards.map((c) =>
        c.id === cardId ? { ...c, metrics: c.metrics.filter((m) => m !== metric) } : c
      ),
    })),

  addFilter: (cardId, dimension) =>
    set((s) => ({
      cards: s.cards.map((c) => {
        if (c.id !== cardId) return c;
        if (c.filters.some((f) => f.dimension === dimension)) return c;
        const next: FilterValue = { dimension, values: [] };
        return { ...c, filters: [...c.filters, next] };
      }),
    })),

  removeFilter: (cardId, dimension) =>
    set((s) => ({
      cards: s.cards.map((c) =>
        c.id === cardId ? { ...c, filters: c.filters.filter((f) => f.dimension !== dimension) } : c
      ),
    })),

  setFilterValues: (cardId, dimension, values) =>
    set((s) => ({
      cards: s.cards.map((c) =>
        c.id === cardId
          ? { ...c, filters: c.filters.map((f) => (f.dimension === dimension ? { ...f, values } : f)) }
          : c
      ),
    })),

  setBrushRange: (cardId, range) =>
    set((s) => ({
      cards: s.cards.map((c) => (c.id === cardId ? { ...c, brushRange: range } : c)),
    })),

  setLayouts: (layouts) =>
    set((s) => {
      const map = new Map(layouts.map((l) => [l.id, l.layout]));
      return {
        cards: s.cards.map((c) => {
          const next = map.get(c.id);
          return next ? { ...c, layout: next } : c;
        }),
      };
    }),
}));
