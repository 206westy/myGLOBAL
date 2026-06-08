'use client';

import { supabase } from '@/lib/supabase/client';
import type { Personnel, PersonnelInput } from './lib/types';

const TABLE = 'personnel';
const JOIN_TABLE = 'personnel_divisions';

// JOIN 으로 personnel + personnel_divisions 를 한 번에 가져와 divisions: string[] 평탄화.
export async function fetchPersonnel(): Promise<Personnel[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*, personnel_divisions(division_code)')
    .order('worker_id', { ascending: true });
  if (error) throw error;
  type Row = Omit<Personnel, 'divisions'> & {
    personnel_divisions: { division_code: string }[] | null;
  };
  return ((data ?? []) as Row[]).map((r) => {
    const { personnel_divisions, ...rest } = r;
    return {
      ...rest,
      divisions: (personnel_divisions ?? []).map((d) => d.division_code),
    } as Personnel;
  });
}

// personnel 본행 insert 후 divisions 매핑 insert.
// 트랜잭션 보장은 admin 도구 + 5행 마스터 특성상 생략 (실패 시 사용자 재시도).
export async function createPersonnel(input: PersonnelInput): Promise<Personnel> {
  const { divisions, ...rest } = input;
  const { data, error } = await supabase
    .from(TABLE)
    .insert(rest)
    .select()
    .single();
  if (error) throw error;
  const created = data as Omit<Personnel, 'divisions'>;
  if (divisions && divisions.length > 0) {
    const { error: divErr } = await supabase
      .from(JOIN_TABLE)
      .insert(
        divisions.map((code) => ({
          personnel_id: created.id,
          division_code: code,
        })),
      );
    if (divErr) throw divErr;
  }
  return { ...created, divisions: divisions ?? [] };
}

// 본행 update 후 personnel_divisions 를 (delete-all + reinsert) 패턴으로 동기화.
// 멤버 수가 작아 비용 무시 가능, 코드 단순성 우선.
export async function updatePersonnel(
  id: number,
  input: Partial<PersonnelInput>,
): Promise<Personnel> {
  const { divisions, ...rest } = input;
  const { data, error } = await supabase
    .from(TABLE)
    .update(rest)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  const updated = data as Omit<Personnel, 'divisions'>;
  if (divisions !== undefined) {
    const { error: delErr } = await supabase
      .from(JOIN_TABLE)
      .delete()
      .eq('personnel_id', id);
    if (delErr) throw delErr;
    if (divisions.length > 0) {
      const { error: insErr } = await supabase
        .from(JOIN_TABLE)
        .insert(
          divisions.map((code) => ({
            personnel_id: id,
            division_code: code,
          })),
        );
      if (insErr) throw insErr;
    }
  }
  return { ...updated, divisions: divisions ?? [] };
}

export async function deletePersonnel(id: number): Promise<void> {
  // personnel_divisions 는 ON DELETE CASCADE 로 자동 정리됨.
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

// lu_business_types 룩업 — 인원 폼의 Division MultiSelect 옵션 소스.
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
