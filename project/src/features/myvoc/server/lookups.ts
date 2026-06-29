import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type { BusinessType, LuCustomer, LuCustomerLine } from '../lib/types';

// BE 계층: 룩업 테이블 + equipment 기반 cascade RPC 를 여기서만 호출한다.

export interface CountryOption {
  code: string;
  name_ko: string | null;
}

export async function listBusinessTypes(): Promise<BusinessType[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .schema('lookup')
    .from('lu_business_types')
    .select('code, name')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as BusinessType[];
}

export async function listCustomers(): Promise<LuCustomer[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .schema('lookup')
    .from('lu_customers')
    .select('code, name, country_code')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LuCustomer[];
}

export async function listCustomerLines(): Promise<LuCustomerLine[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .schema('lookup')
    .from('lu_customer_lines')
    .select('code, name, customer_code')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LuCustomerLine[];
}

// ─── equipment 기반 cascade (국가 → BT → 고객사 → 라인) ───────────────

export async function listEquipmentCountries(): Promise<CountryOption[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('get_voc_countries');
  if (error) throw error;
  return (data ?? []) as CountryOption[];
}

export async function listEquipmentBusinessTypes(
  countryCode: string,
): Promise<BusinessType[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('get_voc_business_types', {
    p_country_code: countryCode,
  });
  if (error) throw error;
  return (data ?? []) as BusinessType[];
}

export async function listEquipmentCustomers(
  countryCode: string,
  btCode: string,
): Promise<LuCustomer[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('get_voc_customers', {
    p_country_code: countryCode,
    p_business_type_code: btCode,
  });
  if (error) throw error;
  return (data ?? []) as LuCustomer[];
}

export async function listEquipmentCustomerLines(
  countryCode: string,
  btCode: string,
  customerCode: string,
): Promise<LuCustomerLine[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('get_voc_customer_lines', {
    p_country_code: countryCode,
    p_business_type_code: btCode,
    p_customer_code: customerCode,
  });
  if (error) throw error;
  return (data ?? []) as LuCustomerLine[];
}
