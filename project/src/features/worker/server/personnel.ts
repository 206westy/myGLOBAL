import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type { Personnel, PersonnelInput } from '../lib/types';

// BE 계층: personnel(+personnel_divisions) 접근을 여기서만 소유한다.

const TABLE = 'personnel';
const DIVISIONS_JOIN = 'personnel_divisions';
const BRANCHES_JOIN = 'personnel_branches';

// JOIN 으로 personnel + personnel_divisions + personnel_branches 를 한 번에
// 가져와 divisions / branches 를 string[] 로 평탄화.
export async function listPersonnel(): Promise<Personnel[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select(
      '*, personnel_divisions(division_code), personnel_branches(branch_office)',
    )
    .order('worker_id', { ascending: true });
  if (error) throw error;
  type Row = Omit<Personnel, 'divisions' | 'branches'> & {
    personnel_divisions: { division_code: string }[] | null;
    personnel_branches: { branch_office: string }[] | null;
  };
  return ((data ?? []) as Row[]).map((r) => {
    const { personnel_divisions, personnel_branches, ...rest } = r;
    return {
      ...rest,
      divisions: (personnel_divisions ?? []).map((d) => d.division_code),
      branches: (personnel_branches ?? []).map((b) => b.branch_office),
    } as Personnel;
  });
}

// personnel 본행 insert 후 divisions / branches 매핑 insert.
// 트랜잭션 보장은 admin 도구 + 5행 마스터 특성상 생략 (실패 시 사용자 재시도).
//
// 중복 정책: worker_id 는 DB 에 unique. 사전 체크로 친절한 메시지 제공.
export async function insertPersonnel(input: PersonnelInput): Promise<Personnel> {
  const supabase = createServiceClient();
  const { divisions, branches, ...rest } = input;

  // 사전 중복 체크
  const { data: existing, error: lookupErr } = await supabase
    .from(TABLE)
    .select('id, worker_id, name')
    .eq('worker_id', input.worker_id)
    .maybeSingle();
  if (lookupErr) throw lookupErr;
  if (existing) {
    if (existing.name === input.name) {
      throw new Error(
        `이미 등록된 사번/이름입니다: ${input.worker_id} (${input.name})`,
      );
    }
    throw new Error(
      `사번 ${input.worker_id} 가 이미 다른 이름(${existing.name})으로 등록돼 있습니다`,
    );
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert(rest)
    .select()
    .single();
  if (error) throw error;
  const created = data as Omit<Personnel, 'divisions' | 'branches'>;
  if (divisions && divisions.length > 0) {
    const { error: divErr } = await supabase.from(DIVISIONS_JOIN).insert(
      divisions.map((code) => ({
        personnel_id: created.id,
        division_code: code,
      })),
    );
    if (divErr) throw divErr;
  }
  if (branches && branches.length > 0) {
    const { error: brErr } = await supabase.from(BRANCHES_JOIN).insert(
      branches.map((office) => ({
        personnel_id: created.id,
        branch_office: office,
      })),
    );
    if (brErr) throw brErr;
  }
  return {
    ...created,
    divisions: divisions ?? [],
    branches: branches ?? [],
  };
}

// 본행 update 후 personnel_divisions / personnel_branches 를 (delete-all + reinsert)
// 패턴으로 동기화. 멤버 수가 작아 비용 무시 가능, 코드 단순성 우선.
export async function patchPersonnel(
  id: number,
  input: Partial<PersonnelInput>,
): Promise<Personnel> {
  const supabase = createServiceClient();
  const { divisions, branches, ...rest } = input;
  const { data, error } = await supabase
    .from(TABLE)
    .update(rest)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  const updated = data as Omit<Personnel, 'divisions' | 'branches'>;

  if (divisions !== undefined) {
    const { error: delErr } = await supabase
      .from(DIVISIONS_JOIN)
      .delete()
      .eq('personnel_id', id);
    if (delErr) throw delErr;
    if (divisions.length > 0) {
      const { error: insErr } = await supabase.from(DIVISIONS_JOIN).insert(
        divisions.map((code) => ({
          personnel_id: id,
          division_code: code,
        })),
      );
      if (insErr) throw insErr;
    }
  }

  if (branches !== undefined) {
    const { error: delErr } = await supabase
      .from(BRANCHES_JOIN)
      .delete()
      .eq('personnel_id', id);
    if (delErr) throw delErr;
    if (branches.length > 0) {
      const { error: insErr } = await supabase.from(BRANCHES_JOIN).insert(
        branches.map((office) => ({
          personnel_id: id,
          branch_office: office,
        })),
      );
      if (insErr) throw insErr;
    }
  }

  return {
    ...updated,
    divisions: divisions ?? [],
    branches: branches ?? [],
  };
}

export async function removePersonnel(id: number): Promise<void> {
  const supabase = createServiceClient();
  // personnel_divisions / personnel_branches 는 ON DELETE CASCADE 로 자동 정리됨.
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

// branches 테이블에서 (country_code, office) 페어 — 인원 폼의
// 국가 ↔ 브랜치 관계형 드롭다운 용.
export interface BranchOptionRow {
  country_code: string;
  office: string;
}

export async function listBranchOptions(): Promise<BranchOptionRow[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('branches')
    .select('country_code, office')
    .not('country_code', 'is', null)
    .not('office', 'is', null);
  if (error) throw error;
  const seen = new Set<string>();
  const result: BranchOptionRow[] = [];
  for (const row of (data ?? []) as {
    country_code: string | null;
    office: string | null;
  }[]) {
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

export async function listBusinessTypes(): Promise<BusinessTypeOption[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .schema('lookup')
    .from('lu_business_types')
    .select('code, name')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as BusinessTypeOption[];
}

// lu_personnel 룩업 — 인원 폼 이름 필드 자동완성용.
// 이름 입력 → worker_id / company / company_code 자동 채움.
// company 는 company_normalizations 에 매핑이 있으면 정규화된 이름으로 치환됨
// (예: '주식회사 에스에이엠' → 'SAM'). 매핑 없으면 lu_personnel 원본 값.
export interface LuPersonnelOption {
  worker_id: string;
  name: string;
  company: string | null;
  company_code: string | null;
}

export async function listLuPersonnel(): Promise<LuPersonnelOption[]> {
  const supabase = createServiceClient();
  const [personnelRes, normsRes] = await Promise.all([
    supabase
      .schema('lookup')
      .from('lu_personnel')
      .select('worker_id, name, company, company_code')
      .order('name', { ascending: true }),
    supabase
      .from('company_normalizations')
      .select('raw_name, normalized_name'),
  ]);
  if (personnelRes.error) throw personnelRes.error;
  if (normsRes.error) throw normsRes.error;

  const normMap = new Map<string, string>();
  for (const n of (normsRes.data ?? []) as {
    raw_name: string;
    normalized_name: string;
  }[]) {
    normMap.set(n.raw_name, n.normalized_name);
  }

  return ((personnelRes.data ?? []) as LuPersonnelOption[]).map((p) => ({
    ...p,
    company: p.company ? (normMap.get(p.company) ?? p.company) : null,
  }));
}

// model_series 의 distinct series — 인원 폼 멀티모델 Select 옵션 소스.
export async function listModelSeriesOptions(): Promise<string[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('model_series')
    .select('series')
    .order('series', { ascending: true });
  if (error) throw error;
  const seen = new Set<string>();
  for (const r of (data ?? []) as { series: string | null }[]) {
    const s = r.series?.trim();
    if (s) seen.add(s);
  }
  return Array.from(seen).sort();
}
