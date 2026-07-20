'use client';

import type { Personnel, PersonnelInput } from './lib/types';

// tier 1 (FE 데이터 클라이언트): route handler(BFF)를 fetch 한다. DB 직접 호출 X.
// 실제 쿼리는 features/worker/server/* (BE) 가 소유.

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

export async function fetchPersonnel(): Promise<Personnel[]> {
  return jsonFetch<Personnel[]>('/api/worker');
}

export async function createPersonnel(input: PersonnelInput): Promise<Personnel> {
  return jsonFetch<Personnel>('/api/worker', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function updatePersonnel(
  id: number,
  input: Partial<PersonnelInput>,
): Promise<Personnel> {
  return jsonFetch<Personnel>(`/api/worker/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deletePersonnel(id: number): Promise<void> {
  await jsonFetch<{ ok: true }>(`/api/worker/${id}`, { method: 'DELETE' });
}

// branches 테이블에서 (country_code, office) 페어 — 인원 폼의
// 국가 ↔ 브랜치 관계형 드롭다운 용.
export interface BranchOptionRow {
  country_code: string;
  office: string;
}

export async function fetchBranchOptions(): Promise<BranchOptionRow[]> {
  return jsonFetch<BranchOptionRow[]>('/api/worker/options?kind=branches');
}

// lu_business_types 룩업 — 인원 폼의 Division MultiSelect 옵션 소스.
export interface BusinessTypeOption {
  code: string;
  name: string;
}

export async function fetchBusinessTypes(): Promise<BusinessTypeOption[]> {
  return jsonFetch<BusinessTypeOption[]>('/api/worker/options?kind=business_types');
}

// lu_personnel 룩업 — 이름 자동완성 + worker_id/company/company_code 자동채움 용.
export interface LuPersonnelOption {
  worker_id: string;
  name: string;
  company: string | null;
  company_code: string | null;
}

export async function fetchLuPersonnel(): Promise<LuPersonnelOption[]> {
  return jsonFetch<LuPersonnelOption[]>('/api/worker/options?kind=lu_personnel');
}

// model_series.series distinct — 멀티모델 Select 옵션 소스.
export async function fetchModelSeriesOptions(): Promise<string[]> {
  return jsonFetch<string[]>('/api/worker/options?kind=model_series');
}
