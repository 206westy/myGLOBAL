import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  BusinessTrip,
  BusinessTripInput,
  PersonnelPickerOption,
} from '../lib/types';

const TABLE = 'business_trips';

// ─────────────────────────────────────────────────────────────
// business_trips CRUD
// ─────────────────────────────────────────────────────────────

export async function listBusinessTrips(): Promise<BusinessTrip[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('start_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as BusinessTrip[];
}

export async function insertBusinessTrip(
  input: BusinessTripInput,
): Promise<BusinessTrip> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as BusinessTrip;
}

export async function patchBusinessTrip(
  id: string,
  input: Partial<BusinessTripInput>,
): Promise<BusinessTrip> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as BusinessTrip;
}

export async function removeBusinessTrip(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

// ─────────────────────────────────────────────────────────────
// 인원 picker — personnel + personnel_branches 조인
// 이름 자동완성에 필요한 최소 컬럼만 반환.
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// lu_models 룩업 — 출장 폼의 ModelPicker (business_type 별 cascading)
// ─────────────────────────────────────────────────────────────

export interface ModelLookupOption {
  name: string;
  business_type_code: string | null;
  series: string | null;     // model_series 매핑 결과 (없으면 null)
}

export async function listModelLookup(): Promise<ModelLookupOption[]> {
  const supabase = createServiceClient();
  const [modelsRes, seriesRes] = await Promise.all([
    supabase
      .schema('lookup')
      .from('lu_models')
      .select('name, business_type_code')
      .order('name', { ascending: true }),
    supabase.from('model_series').select('model_name, series'),
  ]);
  if (modelsRes.error) throw modelsRes.error;
  if (seriesRes.error) throw seriesRes.error;

  const seriesMap = new Map<string, string>();
  for (const s of (seriesRes.data ?? []) as {
    model_name: string;
    series: string;
  }[]) {
    seriesMap.set(s.model_name, s.series);
  }

  return ((modelsRes.data ?? []) as {
    name: string;
    business_type_code: string | null;
  }[]).map((m) => ({
    name: m.name,
    business_type_code: m.business_type_code,
    series: seriesMap.get(m.name) ?? null,
  }));
}

export async function listPersonnelForPicker(): Promise<PersonnelPickerOption[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('personnel')
    .select(
      'id, worker_id, name, company, engineer_level, subsidiary, country_code, personnel_branches(branch_office)',
    )
    .order('name', { ascending: true });
  if (error) throw error;

  type Row = {
    id: number;
    worker_id: string;
    name: string;
    company: string | null;
    engineer_level: number | null;
    subsidiary: string | null;
    country_code: string | null;
    personnel_branches: { branch_office: string }[] | null;
  };

  return ((data ?? []) as Row[]).map((r) => ({
    personnel_id: r.id,
    worker_id: r.worker_id,
    name: r.name,
    company: r.company,
    engineer_level: r.engineer_level,
    subsidiary: r.subsidiary,
    country_code: r.country_code,
    branches: (r.personnel_branches ?? []).map((b) => b.branch_office),
  }));
}
