'use client';

import { supabase } from '@/lib/supabase/client';
import type { Branch, BranchInput } from './types';

const TABLE = 'branches';

export async function fetchBranches(): Promise<Branch[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('customer_line_code', { ascending: true });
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
