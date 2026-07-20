'use client';

import type {
  CompanyNormalizationInput,
  CompanyNormalizationSaveResult,
  CompanyRow,
} from './lib/types';

// tier 1: BFF (route handler) 만 호출. DB 직접 호출 X.

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = `요청 실패 (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // ignore body parse failure
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { 'content-type': 'application/json' };

export async function fetchCompanyRows(): Promise<CompanyRow[]> {
  return jsonFetch<CompanyRow[]>('/api/company');
}

export async function saveCompanyNormalization(
  input: CompanyNormalizationInput,
): Promise<CompanyNormalizationSaveResult> {
  return jsonFetch<CompanyNormalizationSaveResult>('/api/company/normalizations', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deleteCompanyNormalization(rawName: string): Promise<void> {
  await jsonFetch<{ ok: true }>(
    `/api/company/normalizations/${encodeURIComponent(rawName)}`,
    { method: 'DELETE' },
  );
}
