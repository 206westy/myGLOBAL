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

// branches 테이블에서 country_code 고유값 목록 (인원 폼 드롭다운용)
export async function fetchBranchCountryCodes(): Promise<string[]> {
  const { data, error } = await supabase
    .from('branches')
    .select('country_code')
    .not('country_code', 'is', null);
  if (error) throw error;
  const set = new Set<string>();
  for (const row of (data ?? []) as { country_code: string | null }[]) {
    if (row.country_code) set.add(row.country_code);
  }
  return Array.from(set).sort();
}

// branches 테이블에서 office(브랜치) 고유값 목록 (인원 폼 드롭다운용)
export async function fetchBranchOffices(): Promise<string[]> {
  const { data, error } = await supabase
    .from('branches')
    .select('office')
    .not('office', 'is', null);
  if (error) throw error;
  const set = new Set<string>();
  for (const row of (data ?? []) as { office: string | null }[]) {
    if (row.office) set.add(row.office);
  }
  return Array.from(set).sort();
}
