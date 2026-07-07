'use client';

import { create } from 'zustand';
import {
  type ChartCardConfig,
  type ChartCardLayout,
  type FilterValue,
} from './types';

// Explorer 형 차트 카드 상태 스토어 팩토리 — feature 가 메트릭/디멘전 키와
// 기본 메트릭을 주입해 자기 스토어를 만든다.
//   export const useReworkCards = createChartCardsStore<MetricKey, DimensionKey>({...})

export interface ChartCardsState<M extends string, D extends string> {
  cards: ChartCardConfig<M, D>[];
  addCard: () => void;
  removeCard: (id: string) => void;

  toggleMetric: (cardId: string, metric: M) => void;
  removeMetric: (cardId: string, metric: M) => void;

  addFilter: (cardId: string, dimension: D) => void;
  removeFilter: (cardId: string, dimension: D) => void;
  setFilterValues: (cardId: string, dimension: D, values: string[]) => void;

  setDateRange: (cardId: string, dateFrom: string | null, dateTo: string | null) => void;
  setBrushRange: (cardId: string, range: [number, number]) => void;
  setLayouts: (layouts: { id: string; layout: ChartCardLayout }[]) => void;
}

interface CreateOptions<M extends string> {
  idPrefix: string;
  defaultMetrics: M[];
  defaultLayout?: Pick<ChartCardLayout, 'w' | 'h'>;
}

export function createChartCardsStore<M extends string, D extends string>(
  opts: CreateOptions<M>,
) {
  const { idPrefix, defaultMetrics, defaultLayout = { w: 12, h: 14 } } = opts;

  let idCounter = 1;
  const nextId = () => `${idPrefix}-${idCounter++}`;

  const defaultCard = (existing: ChartCardConfig<M, D>[] = []): ChartCardConfig<M, D> => {
    const maxY = existing.reduce((acc, c) => Math.max(acc, c.layout.y + c.layout.h), 0);
    return {
      id: nextId(),
      metrics: [...defaultMetrics],
      filters: [],
      dateFrom: null,
      dateTo: null,
      brushRange: [0, 100],
      layout: { x: 0, y: maxY, ...defaultLayout },
    };
  };

  return create<ChartCardsState<M, D>>((set) => ({
    cards: [defaultCard()],

    addCard: () => set((s) => ({ cards: [...s.cards, defaultCard(s.cards)] })),
    removeCard: (id) => set((s) => ({ cards: s.cards.filter((c) => c.id !== id) })),

    toggleMetric: (cardId, metric) =>
      set((s) => ({
        cards: s.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                metrics: c.metrics.includes(metric)
                  ? c.metrics.filter((m) => m !== metric)
                  : [...c.metrics, metric],
              }
            : c,
        ),
      })),

    removeMetric: (cardId, metric) =>
      set((s) => ({
        cards: s.cards.map((c) =>
          c.id === cardId ? { ...c, metrics: c.metrics.filter((m) => m !== metric) } : c,
        ),
      })),

    addFilter: (cardId, dimension) =>
      set((s) => ({
        cards: s.cards.map((c) => {
          if (c.id !== cardId) return c;
          if (c.filters.some((f) => f.dimension === dimension)) return c;
          const next: FilterValue<D> = { dimension, values: [] };
          return { ...c, filters: [...c.filters, next] };
        }),
      })),

    removeFilter: (cardId, dimension) =>
      set((s) => ({
        cards: s.cards.map((c) =>
          c.id === cardId ? { ...c, filters: c.filters.filter((f) => f.dimension !== dimension) } : c,
        ),
      })),

    setFilterValues: (cardId, dimension, values) =>
      set((s) => ({
        cards: s.cards.map((c) =>
          c.id === cardId
            ? { ...c, filters: c.filters.map((f) => (f.dimension === dimension ? { ...f, values } : f)) }
            : c,
        ),
      })),

    setDateRange: (cardId, dateFrom, dateTo) =>
      set((s) => ({
        cards: s.cards.map((c) =>
          c.id === cardId ? { ...c, dateFrom, dateTo, brushRange: [0, 100] } : c,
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
}

// 필터 배열 → API filters 객체 (빈 선택은 All 로 간주해 제외)
export const filtersToRecord = <D extends string>(filters: FilterValue<D>[]) =>
  Object.fromEntries(
    filters.filter((f) => f.values.length > 0).map((f) => [f.dimension, f.values]),
  ) as Partial<Record<D, string[]>>;
