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

  // 중복 customer_line_name 사전 차단 (친절한 메시지)
  const { data: dup, error: dupErr } = await supabase
    .from(TABLE)
    .select('id')
    .eq('customer_line_name', input.customer_line_name)
    .maybeSingle();
  if (dupErr) throw dupErr;
  if (dup) {
    throw new Error(
      `이미 등록된 Customer Line Name 입니다: ${input.customer_line_name}`,
    );
  }

  // customer_line_code 는 SAP 임포트에서 채워지는 NOT NULL 컬럼.
  // admin 폼에서 신규 생성 시 비어있으면 customer_line_name 으로 자동 채움.
  const payload = {
    ...input,
    customer_line_code: input.customer_line_name,
  };

  const { data, error } = await supabase
    .from(TABLE)
    .insert(payload)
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

  // customer_line_name 수정 시 다른 행과 충돌 차단
  if (input.customer_line_name !== undefined) {
    const { data: dup, error: dupErr } = await supabase
      .from(TABLE)
      .select('id')
      .eq('customer_line_name', input.customer_line_name)
      .neq('id', id)
      .maybeSingle();
    if (dupErr) throw dupErr;
    if (dup) {
      throw new Error(
        `이미 등록된 Customer Line Name 입니다: ${input.customer_line_name}`,
      );
    }
  }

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
    .schema('lookup')
    .from('lu_countries')
    .select('code, name_ko')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CountryOption[];
}
