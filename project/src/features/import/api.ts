'use client';

import type { ImportLogEntry } from './lib/types';

// tier 1 (FE 데이터 클라이언트): import 조회는 route handler(BFF)를 fetch 한다.
// (CSV 업로드 SSE 는 lib/import-client.ts 가 담당)

async function jsonFetch<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    let msg = `요청 실패 (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // 본문 파싱 실패 시 기본 메시지 유지
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export interface ImportStatusData {
  hasPrevMonthData: boolean;
  lastImportAt: string | null;
}

export async function fetchImportStatus(
  previousMonthYM: string,
  sinceISO: string,
): Promise<ImportStatusData> {
  const q = new URLSearchParams({ prevMonth: previousMonthYM, since: sinceISO });
  return jsonFetch<ImportStatusData>(`/api/import/status?${q}`);
}

export async function fetchImportHistory(): Promise<ImportLogEntry[]> {
  return jsonFetch<ImportLogEntry[]>('/api/import/history');
}
