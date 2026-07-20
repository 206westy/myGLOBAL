import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  CompanyNormalization,
  CompanyNormalizationInput,
  CompanyNormalizationSaveResult,
  CompanyRow,
} from '../lib/types';

const TABLE = 'company_normalizations';

// ─────────────────────────────────────────────────────────────
// 머지 조회: lu_personnel distinct(company) + company_normalizations + 인원 수
// ─────────────────────────────────────────────────────────────

export async function listCompanyRows(): Promise<CompanyRow[]> {
  const supabase = createServiceClient();

  // 1) lu_personnel 에서 company 모두 조회 → 메모리에서 distinct + 카운트
  const { data: personnel, error: pErr } = await supabase
    .schema('lookup')
    .from('lu_personnel')
    .select('company');
  if (pErr) throw pErr;

  const counts = new Map<string, number>();
  for (const row of (personnel ?? []) as { company: string | null }[]) {
    const raw = row.company?.trim();
    if (!raw) continue;
    counts.set(raw, (counts.get(raw) ?? 0) + 1);
  }

  // 2) 모든 정규화 매핑
  const { data: norms, error: nErr } = await supabase
    .from(TABLE)
    .select('*');
  if (nErr) throw nErr;
  const normMap = new Map<string, CompanyNormalization>();
  for (const n of (norms ?? []) as CompanyNormalization[]) {
    normMap.set(n.raw_name, n);
  }

  // 3) lu_personnel 에 더 이상 없지만 매핑만 남아있는 raw_name 도 포함시켜야
  //    사용자가 인지하고 정리할 수 있음 (orphan 매핑)
  const allRawNames = new Set<string>([
    ...counts.keys(),
    ...normMap.keys(),
  ]);

  const rows: CompanyRow[] = [];
  for (const raw of allRawNames) {
    const n = normMap.get(raw);
    rows.push({
      raw_name: raw,
      normalized_name: n?.normalized_name ?? null,
      note: n?.note ?? null,
      count: counts.get(raw) ?? 0,
      updated_at: n?.updated_at ?? null,
    });
  }

  return rows.sort((a, b) => a.raw_name.localeCompare(b.raw_name, 'ko'));
}

// ─────────────────────────────────────────────────────────────
// company_normalizations CRUD
// ─────────────────────────────────────────────────────────────

// upsert by raw_name (PK) + 같은 raw 값을 가진 personnel.company 도 함께 정규화.
// → admin 이 매핑을 추가하자마자 기존 인원 마스터에 반영됨.
// 수동으로 다른 값으로 편집된 personnel 행은 WHERE 조건에서 빠져나가 보호됨.
export async function upsertCompanyNormalization(
  input: CompanyNormalizationInput,
): Promise<CompanyNormalizationSaveResult> {
  const supabase = createServiceClient();

  // 1) 매핑 upsert
  const { data, error } = await supabase
    .from(TABLE)
    .upsert(
      {
        raw_name: input.raw_name,
        normalized_name: input.normalized_name,
        note: input.note ?? null,
      },
      { onConflict: 'raw_name' },
    )
    .select()
    .single();
  if (error) throw error;

  // 2) personnel 일괄 갱신. raw_name 과 정확히 일치하는 company 만 대상.
  //    (이미 정규화 값이거나 admin 이 수동 편집한 행은 안 건드림.)
  let updatedCount = 0;
  if (input.raw_name !== input.normalized_name) {
    const { data: updRows, error: updErr } = await supabase
      .from('personnel')
      .update({ company: input.normalized_name })
      .eq('company', input.raw_name)
      .select('id');
    if (updErr) throw updErr;
    updatedCount = (updRows ?? []).length;
  }

  return {
    normalization: data as CompanyNormalization,
    personnel_updated: updatedCount,
  };
}

export async function removeCompanyNormalization(rawName: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('raw_name', rawName);
  if (error) throw error;
}
