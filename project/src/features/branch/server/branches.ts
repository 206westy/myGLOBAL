import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type { Branch, BranchInput } from '../lib/types';

// BE 계층: branches 테이블 접근을 여기서만 소유한다. (route handler 만 호출)

const TABLE = 'branches';

export async function listBranches(): Promise<Branch[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('customer_line_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Branch[];
}

export async function insertBranch(input: BranchInput): Promise<Branch> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as Branch;
}

export async function patchBranch(
  id: string,
  input: Partial<BranchInput>,
): Promise<Branch> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Branch;
}

export async function removeBranch(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

export interface CountryOption {
  code: string;
  name_ko: string | null;
}

export async function listCountries(): Promise<CountryOption[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('lu_countries')
    .select('code, name_ko')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CountryOption[];
}
