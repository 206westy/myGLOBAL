'use client';

import { create } from 'zustand';

// Detail(Breakdown) 탭 비교 기간 — 전역 필터바에서 조작하는 공유 상태.
// 캘린더 4번 대신 "기준월(anchor) + 구간 길이(months)" 로 P0/P1 을 자동 파생한다.
//   P1(현재) = [anchor-(N-1) … anchor],  P0(비교) = [anchor-(2N-1) … anchor-N]

export type CompareMonths = 1 | 3 | 6 | 12;

export const COMPARE_PRESETS: { value: CompareMonths; label: string }[] = [
  { value: 1,  label: '1M' },
  { value: 3,  label: '3M' },
  { value: 6,  label: '6M' },
  { value: 12, label: '1Y' },
];

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export interface CompareWindow {
  from: string;
  to: string;
}

export function derivePeriods(anchor: string, months: number): { p0: CompareWindow; p1: CompareWindow } {
  return {
    p1: { from: shiftMonth(anchor, -(months - 1)), to: anchor },
    p0: { from: shiftMonth(anchor, -(2 * months - 1)), to: shiftMonth(anchor, -months) },
  };
}

interface ComparePeriodState {
  anchor: string;        // 'YYYY-MM' (기본: 시스템 현재월)
  months: CompareMonths; // 구간 길이
  setAnchor: (anchor: string) => void;
  setMonths: (months: CompareMonths) => void;
}

export const useComparePeriod = create<ComparePeriodState>((set) => ({
  anchor: currentMonth(),
  months: 1,
  setAnchor: (anchor) => set({ anchor }),
  setMonths: (months) => set({ months }),
}));
