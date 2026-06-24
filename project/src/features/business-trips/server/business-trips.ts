import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  BusinessTrip,
  BusinessTripInput,
  PersonnelPickerOption,
} from '../lib/types';

const TABLE = 'business_trips';

// ─────────────────────────────────────────────────────────────
// business_trips CRUD (V1: insert 만)
// ─────────────────────────────────────────────────────────────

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

// ─────────────────────────────────────────────────────────────
// 인원 picker — personnel + personnel_branches 조인
// 이름 자동완성에 필요한 최소 컬럼만 반환.
// ─────────────────────────────────────────────────────────────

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
