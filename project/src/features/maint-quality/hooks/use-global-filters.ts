'use client';

import { create } from 'zustand';
import { type DimensionKey, type FilterValue } from '../lib/types';
import { filtersToRecord } from './use-rework-cards';

// Explorer 를 제외한 탭(Overview/Drivers/Chronic/Heatmap/Raw Data)이 공유하는
// 전역 필터 + 년월 범위. Explorer 는 카드별 독립 필터라 전역 상태와 분리한다.

interface GlobalFiltersState {
  filters: FilterValue[];
  dateFrom: string | null; // 'YYYY-MM'
  dateTo: string | null;

  addFilter: (dimension: DimensionKey) => void;
  removeFilter: (dimension: DimensionKey) => void;
  setFilterValues: (dimension: DimensionKey, values: string[]) => void;
  setDateRange: (dateFrom: string | null, dateTo: string | null) => void;
  clearAll: () => void;
}

export const useGlobalFilters = create<GlobalFiltersState>((set) => ({
  filters: [],
  dateFrom: null,
  dateTo: null,

  addFilter: (dimension) =>
    set((s) =>
      s.filters.some((f) => f.dimension === dimension)
        ? s
        : { filters: [...s.filters, { dimension, values: [] }] },
    ),

  removeFilter: (dimension) =>
    set((s) => ({ filters: s.filters.filter((f) => f.dimension !== dimension) })),

  setFilterValues: (dimension, values) =>
    set((s) => ({
      filters: s.filters.map((f) => (f.dimension === dimension ? { ...f, values } : f)),
    })),

  setDateRange: (dateFrom, dateTo) => set({ dateFrom, dateTo }),

  clearAll: () => set({ filters: [], dateFrom: null, dateTo: null }),
}));

// 탭 쿼리 파라미터로 바로 쓰는 셀렉터 훅
export function useGlobalFilterParams() {
  const filters = useGlobalFilters((s) => s.filters);
  const dateFrom = useGlobalFilters((s) => s.dateFrom);
  const dateTo = useGlobalFilters((s) => s.dateTo);
  return { filters: filtersToRecord(filters), dateFromMonth: dateFrom, dateToMonth: dateTo };
}
