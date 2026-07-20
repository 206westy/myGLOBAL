import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type { ModelRow, ModelSeries, ModelSeriesInput } from '../lib/types';

const TABLE = 'model_series';

// ─────────────────────────────────────────────────────────────
// 머지 조회: lu_models distinct(name) + model_series + code 카운트
// ─────────────────────────────────────────────────────────────

export async function listModelRows(): Promise<ModelRow[]> {
  const supabase = createServiceClient();

  // 1) lu_models 의 name 전부 조회 → 메모리에서 distinct + 카운트
  const { data: models, error: mErr } = await supabase
    .schema('lookup')
    .from('lu_models')
    .select('name');
  if (mErr) throw mErr;

  const counts = new Map<string, number>();
  for (const r of (models ?? []) as { name: string | null }[]) {
    const name = r.name?.trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  // 2) 모든 시리즈 매핑
  const { data: series, error: sErr } = await supabase.from(TABLE).select('*');
  if (sErr) throw sErr;
  const seriesMap = new Map<string, ModelSeries>();
  for (const s of (series ?? []) as ModelSeries[]) {
    seriesMap.set(s.model_name, s);
  }

  // 3) lu_models 에 더 이상 없지만 매핑만 남은 model_name 도 포함 (orphan)
  const all = new Set<string>([...counts.keys(), ...seriesMap.keys()]);
  const rows: ModelRow[] = [];
  for (const name of all) {
    const s = seriesMap.get(name);
    rows.push({
      model_name: name,
      series: s?.series ?? null,
      note: s?.note ?? null,
      code_count: counts.get(name) ?? 0,
      updated_at: s?.updated_at ?? null,
    });
  }

  return rows.sort((a, b) => a.model_name.localeCompare(b.model_name, 'ko'));
}

// ─────────────────────────────────────────────────────────────
// model_series CRUD
// ─────────────────────────────────────────────────────────────

export async function upsertModelSeries(
  input: ModelSeriesInput,
): Promise<ModelSeries> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .upsert(
      {
        model_name: input.model_name,
        series: input.series,
        note: input.note ?? null,
      },
      { onConflict: 'model_name' },
    )
    .select()
    .single();
  if (error) throw error;
  return data as ModelSeries;
}

export async function removeModelSeries(modelName: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('model_name', modelName);
  if (error) throw error;
}
