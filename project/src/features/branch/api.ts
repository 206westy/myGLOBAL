'use client';

import type { Branch, BranchInput } from './lib/types';

// tier 1 (FE 데이터 클라이언트): route handler(BFF)를 fetch 한다. DB 직접 호출 X.
// 실제 쿼리는 features/branch/server/* (BE) 가 소유.

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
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

const JSON_HEADERS = { 'content-type': 'application/json' };

export async function fetchBranches(): Promise<Branch[]> {
  return jsonFetch<Branch[]>('/api/branch');
}

export async function createBranch(input: BranchInput): Promise<Branch> {
  return jsonFetch<Branch>('/api/branch', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function updateBranch(
  id: string,
  input: Partial<BranchInput>,
): Promise<Branch> {
  return jsonFetch<Branch>(`/api/branch/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deleteBranch(id: string): Promise<void> {
  await jsonFetch<{ ok: true }>(`/api/branch/${id}`, { method: 'DELETE' });
}

// lu_countries 룩업 — branch 폼의 country_code Select 옵션 소스.
export interface CountryOption {
  code: string;
  name_ko: string | null;
}

export async function fetchCountries(): Promise<CountryOption[]> {
  return jsonFetch<CountryOption[]>('/api/branch/countries');
}
