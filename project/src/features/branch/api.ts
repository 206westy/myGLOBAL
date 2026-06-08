'use client';

import { supabase } from '@/lib/supabase/client';
import type { Branch, BranchInput } from './lib/types';

const TABLE = 'branches';

export async function fetchBranches(): Promise<Branch[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('customer_line_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Branch[];
}

export async function createBranch(input: BranchInput): Promise<Branch> {
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as Branch;
}

export async function updateBranch(
  id: string,
  input: Partial<BranchInput>,
): Promise<Branch> {
  const { data, error } = await supabase
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Branch;
}

export async function deleteBranch(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

// lu_countries 룩업 — branch 폼의 country_code Select 옵션 소스.
export interface CountryOption {
  code: string;
  name_ko: string | null;
}

export async function fetchCountries(): Promise<CountryOption[]> {
  const { data, error } = await supabase
    .from('lu_countries')
    .select('code, name_ko')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CountryOption[];
}
