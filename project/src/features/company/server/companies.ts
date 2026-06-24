import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  CompanyNormalization,
  CompanyNormalizationInput,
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

// upsert by raw_name (PK)
export async function upsertCompanyNormalization(
  input: CompanyNormalizationInput,
): Promise<CompanyNormalization> {
  const supabase = createServiceClient();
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
  return data as CompanyNormalization;
}

export async function removeCompanyNormalization(rawName: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('raw_name', rawName);
  if (error) throw error;
}
