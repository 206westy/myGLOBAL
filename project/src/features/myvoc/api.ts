'use client';

import { supabase } from '@/lib/supabase/client';
import type {
  VocMeeting,
  VocMeetingCreate,
  VocMeetingUpdate,
  VocMeetingResult,
  VocAttachment,
  BusinessType,
  LuCustomer,
  LuCustomerLine,
} from './lib/types';
import { ATTACH_BUCKET } from './lib/attachments';

const TABLE = 'voc_meetings';
const ATTACH_TABLE = 'voc_meeting_attachments';

// ─── 미팅 조회 헬퍼: DB row → VocMeeting (이름 flatten) ──────────────

type RawMeeting = {
  id: string;
  title: string;
  meeting_date: string;
  business_type_code: string | null;
  customer_code: string | null;
  customer_line_code: string | null;
  country_code: string | null;
  meeting_type: string | null;
  location: string | null;
  created_by: string | null;
  customer_contact: string | null;
  purpose: string | null;
  result: string | null;
  action_items: string | null;
  memo: string | null;
  next_meeting_date: string | null;
  status: VocMeeting['status'];
  series_id: string | null;
  created_at: string;
  updated_at: string;
  business_type: { code: string; name: string } | null;
  customer: { code: string; name: string; country_code: string | null } | null;
  customer_line: { code: string; name: string } | null;
  country: { code: string; name_ko: string | null } | null;
  attachments: VocAttachment[];
};

function flattenMeeting(raw: RawMeeting): VocMeeting {
  return {
    ...raw,
    business_type_name: raw.business_type?.name ?? null,
    customer_name:      raw.customer?.name ?? null,
    customer_line_name: raw.customer_line?.name ?? null,
    country_name:       raw.country?.name_ko ?? null,
    attachments:        raw.attachments ?? [],
  };
}

const SELECT_QUERY = `
  *,
  business_type:lu_business_types(code, name),
  customer:lu_customers(code, name, country_code),
  customer_line:lu_customer_lines(code, name),
  country:lu_countries(code, name_ko),
  attachments:voc_meeting_attachments(*)
`;

// ─── 미팅 CRUD ────────────────────────────────────────────────────────

export async function fetchMeetings(): Promise<VocMeeting[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_QUERY)
    .order('meeting_date', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as RawMeeting[]).map(flattenMeeting);
}

export async function fetchMeeting(id: string): Promise<VocMeeting> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_QUERY)
    .eq('id', id)
    .single();
  if (error) throw error;
  return flattenMeeting(data as unknown as RawMeeting);
}

export async function createMeeting(input: VocMeetingCreate): Promise<VocMeeting> {
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select(SELECT_QUERY)
    .single();
  if (error) throw error;
  return flattenMeeting(data as unknown as RawMeeting);
}

export async function updateMeeting(
  id: string,
  input: VocMeetingUpdate,
): Promise<VocMeeting> {
  const { data, error } = await supabase
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select(SELECT_QUERY)
    .single();
  if (error) throw error;
  return flattenMeeting(data as unknown as RawMeeting);
}

export async function completeMeeting(
  id: string,
  result: VocMeetingResult,
): Promise<VocMeeting> {
  const payload = { ...result, status: result.status ?? ('완료' as const) };
  return updateMeeting(id, payload);
}

export async function deleteMeeting(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}

// ─── 첨부 파일 ────────────────────────────────────────────────────────

export async function fetchAttachments(meetingId: string): Promise<VocAttachment[]> {
  const { data, error } = await supabase
    .from(ATTACH_TABLE)
    .select('*')
    .eq('meeting_id', meetingId)
    .order('uploaded_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as VocAttachment[];
}

export async function createAttachment(
  meetingId: string,
  attach: Omit<VocAttachment, 'id' | 'meeting_id' | 'uploaded_at'>,
): Promise<VocAttachment> {
  const { data, error } = await supabase
    .from(ATTACH_TABLE)
    .insert({ ...attach, meeting_id: meetingId })
    .select()
    .single();
  if (error) throw error;
  return data as VocAttachment;
}

export async function deleteAttachment(
  attachId: string,
  filePath: string,
): Promise<void> {
  await supabase.storage.from(ATTACH_BUCKET).remove([filePath]);
  const { error } = await supabase.from(ATTACH_TABLE).delete().eq('id', attachId);
  if (error) throw error;
}

// ─── 룩업 ─────────────────────────────────────────────────────────────

export async function fetchBusinessTypes(): Promise<BusinessType[]> {
  const { data, error } = await supabase
    .from('lu_business_types')
    .select('code, name')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as BusinessType[];
}

export async function fetchCustomers(): Promise<LuCustomer[]> {
  const { data, error } = await supabase
    .from('lu_customers')
    .select('code, name, country_code')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LuCustomer[];
}

export async function fetchCustomerLines(): Promise<LuCustomerLine[]> {
  const { data, error } = await supabase
    .from('lu_customer_lines')
    .select('code, name, customer_code')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LuCustomerLine[];
}

// ─── Equipment 기반 cascade 룩업 (국가 → BT → 고객사 → 라인) ─────────

export interface CountryOption {
  code: string;
  name_ko: string | null;
}

export async function fetchEquipmentCountries(): Promise<CountryOption[]> {
  const { data, error } = await supabase.rpc('get_voc_countries');
  if (error) throw error;
  return (data ?? []) as CountryOption[];
}

export async function fetchEquipmentBusinessTypes(countryCode: string): Promise<BusinessType[]> {
  const { data, error } = await supabase.rpc('get_voc_business_types', {
    p_country_code: countryCode,
  });
  if (error) throw error;
  return (data ?? []) as BusinessType[];
}

export async function fetchEquipmentCustomers(
  countryCode: string,
  btCode: string,
): Promise<LuCustomer[]> {
  const { data, error } = await supabase.rpc('get_voc_customers', {
    p_country_code: countryCode,
    p_business_type_code: btCode,
  });
  if (error) throw error;
  return (data ?? []) as LuCustomer[];
}

export async function fetchEquipmentCustomerLines(
  countryCode: string,
  btCode: string,
  customerCode: string,
): Promise<LuCustomerLine[]> {
  const { data, error } = await supabase.rpc('get_voc_customer_lines', {
    p_country_code: countryCode,
    p_business_type_code: btCode,
    p_customer_code: customerCode,
  });
  if (error) throw error;
  return (data ?? []) as LuCustomerLine[];
}
