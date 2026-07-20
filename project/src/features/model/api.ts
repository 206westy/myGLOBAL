'use client';

import type { ModelRow, ModelSeries, ModelSeriesInput } from './lib/types';

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = `요청 실패 (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { 'content-type': 'application/json' };

export async function fetchModelRows(): Promise<ModelRow[]> {
  return jsonFetch<ModelRow[]>('/api/model');
}

export async function saveModelSeries(input: ModelSeriesInput): Promise<ModelSeries> {
  return jsonFetch<ModelSeries>('/api/model/series', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deleteModelSeries(modelName: string): Promise<void> {
  await jsonFetch<{ ok: true }>(
    `/api/model/series/${encodeURIComponent(modelName)}`,
    { method: 'DELETE' },
  );
}
