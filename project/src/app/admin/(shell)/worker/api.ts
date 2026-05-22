'use client';

import { supabase } from '@/lib/supabase/client';
import type { Personnel, PersonnelInput } from './types';

const TABLE = 'personnel';

export async function fetchPersonnel(): Promise<Personnel[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('worker_id', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Personnel[];
}

export async function createPersonnel(input: PersonnelInput): Promise<Personnel> {
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as Personnel;
}

export async function updatePersonnel(
  id: number,
  input: Partial<PersonnelInput>,
): Promise<Personnel> {
  const { data, error } = await supabase
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Personnel;
}

export async function deletePersonnel(id: number): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

// branches 테이블에서 (country_code, office) 페어 — 인원 폼의
// 국가 ↔ 브랜치 관계형 드롭다운 (국가 선택 시 그 국가의 브랜치만 표시) 용.
export interface BranchOptionRow {
  country_code: string;
  office: string;
}

export async function fetchBranchOptions(): Promise<BranchOptionRow[]> {
  const { data, error } = await supabase
    .from('branches')
    .select('country_code, office')
    .not('country_code', 'is', null)
    .not('office', 'is', null);
  if (error) throw error;
  // 중복 제거 (country+office 조합 기준)
  const seen = new Set<string>();
  const result: BranchOptionRow[] = [];
  for (const row of (data ?? []) as { country_code: string | null; office: string | null }[]) {
    if (!row.country_code || !row.office) continue;
    const key = `${row.country_code}|${row.office}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ country_code: row.country_code, office: row.office });
  }
  return result;
}

// lu_business_types 룩업 — 인원 폼의 Division Select 옵션 소스.
export interface BusinessTypeOption {
  code: string;
  name: string;
}

export async function fetchBusinessTypes(): Promise<BusinessTypeOption[]> {
  const { data, error } = await supabase
    .from('lu_business_types')
    .select('code, name')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as BusinessTypeOption[];
}
