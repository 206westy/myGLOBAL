'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  AggPoint,
  AggRequest,
  ChronicEquip,
  ContributionNode,
  ContributionRequest,
  FilterOptions,
  OrdersRequest,
  OrdersResponse,
} from '../lib/types';

// BFF 호출 훅. 필터 조합별로 TanStack Query 캐시가 형성되어
// 드래그앤드롭 반복 조작에도 동일 요청은 네트워크를 다시 타지 않는다.

const BASE = '/api/dashboard/maint-quality';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error ?? `${path} 요청 실패`);
  return json as T;
}

export function useReworkAgg(req: AggRequest, enabled = true) {
  return useQuery({
    queryKey: ['maint-quality', 'agg', req],
    queryFn: () => postJson<AggPoint[]>('/agg', req),
    enabled,
  });
}

// 캐스케이드 옵션: 활성 필터/기간을 넘기면 각 디멘전 옵션이
// (자기 자신 제외) 나머지 필터 기준으로 좁혀져 온다.
export function useFilterOptions(req: Omit<AggRequest, 'bucket' | 'groupBy'> = {}) {
  return useQuery({
    queryKey: ['maint-quality', 'options', req],
    queryFn: () => postJson<FilterOptions>('/options', req),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev, // 필터 변경 시 드롭다운 깜빡임 방지
  });
}

export function useChronicEquipment(req: Omit<AggRequest, 'bucket' | 'groupBy'> & { limit?: number }) {
  return useQuery({
    queryKey: ['maint-quality', 'equipment', req],
    queryFn: () => postJson<ChronicEquip[]>('/equipment', req),
  });
}

export function useOrders(req: OrdersRequest) {
  return useQuery({
    queryKey: ['maint-quality', 'orders', req],
    queryFn: () => postJson<OrdersResponse>('/orders', req),
  });
}

// 기여도 분해 — 드릴 레벨(path)마다 lazy 조회. 동일 (path, 기간, 필터) 조합은 캐시 재사용.
export function useReworkContribution(req: ContributionRequest, enabled = true) {
  return useQuery({
    queryKey: ['maint-quality', 'contribution', req],
    queryFn: () => postJson<ContributionNode[]>('/contribution', req),
    enabled,
    placeholderData: (prev) => prev, // 드릴다운 시 이전 레벨 잔상 유지(깜빡임 방지)
  });
}
