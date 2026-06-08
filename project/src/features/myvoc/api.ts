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

// tier 1 (FE 데이터 클라이언트): route handler(BFF)를 fetch 한다. DB 직접 호출 X.
// 실제 쿼리는 features/myvoc/server/* (BE) 가 소유. 공개 함수 시그니처는 기존과 동일 유지.

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = `요청 실패 (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // 본문 파싱 실패 시 기본 메시지 유지
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { 'content-type': 'application/json' };

// ─── 미팅 CRUD ────────────────────────────────────────────────────────

export async function fetchMeetings(): Promise<VocMeeting[]> {
  return jsonFetch<VocMeeting[]>('/api/myvoc/meetings');
}

export async function fetchMeeting(id: string): Promise<VocMeeting> {
  return jsonFetch<VocMeeting>(`/api/myvoc/meetings/${id}`);
}

export async function createMeeting(input: VocMeetingCreate): Promise<VocMeeting> {
  return jsonFetch<VocMeeting>('/api/myvoc/meetings', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function updateMeeting(
  id: string,
  input: VocMeetingUpdate,
): Promise<VocMeeting> {
  return jsonFetch<VocMeeting>(`/api/myvoc/meetings/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function completeMeeting(
  id: string,
  result: VocMeetingResult,
): Promise<VocMeeting> {
  const payload = { ...result, status: result.status ?? ('완료' as const) };
  return updateMeeting(id, payload);
}

export async function deleteMeeting(id: string): Promise<void> {
  await jsonFetch<{ ok: true }>(`/api/myvoc/meetings/${id}`, { method: 'DELETE' });
}

// ─── 룩업 ─────────────────────────────────────────────────────────────

export async function fetchBusinessTypes(): Promise<BusinessType[]> {
  return jsonFetch<BusinessType[]>('/api/myvoc/lookups?kind=business_types');
}

export async function fetchCustomers(): Promise<LuCustomer[]> {
  return jsonFetch<LuCustomer[]>('/api/myvoc/lookups?kind=customers');
}

export async function fetchCustomerLines(): Promise<LuCustomerLine[]> {
  return jsonFetch<LuCustomerLine[]>('/api/myvoc/lookups?kind=customer_lines');
}

// ─── Equipment 기반 cascade 룩업 (국가 → BT → 고객사 → 라인) ─────────

export interface CountryOption {
  code: string;
  name_ko: string | null;
}

export async function fetchEquipmentCountries(): Promise<CountryOption[]> {
  return jsonFetch<CountryOption[]>('/api/myvoc/equipment?level=countries');
}

export async function fetchEquipmentBusinessTypes(
  countryCode: string,
): Promise<BusinessType[]> {
  const q = new URLSearchParams({ level: 'business_types', country: countryCode });
  return jsonFetch<BusinessType[]>(`/api/myvoc/equipment?${q}`);
}

export async function fetchEquipmentCustomers(
  countryCode: string,
  btCode: string,
): Promise<LuCustomer[]> {
  const q = new URLSearchParams({
    level: 'customers',
    country: countryCode,
    bt: btCode,
  });
  return jsonFetch<LuCustomer[]>(`/api/myvoc/equipment?${q}`);
}

export async function fetchEquipmentCustomerLines(
  countryCode: string,
  btCode: string,
  customerCode: string,
): Promise<LuCustomerLine[]> {
  const q = new URLSearchParams({
    level: 'customer_lines',
    country: countryCode,
    bt: btCode,
    customer: customerCode,
  });
  return jsonFetch<LuCustomerLine[]>(`/api/myvoc/equipment?${q}`);
}

// ─── 첨부 파일 ────────────────────────────────────────────────────────
// NOTE: 첨부는 Supabase Storage 업로드를 동반하므로 이번 계층화 패스에서는
// 보류(클라이언트 직접 유지). storage 어댑터 정리 시 server 계층으로 이관 예정.

export async function fetchAttachments(meetingId: string): Promise<VocAttachment[]> {
  const { data, error } = await supabase
    .from('voc_meeting_attachments')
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
    .from('voc_meeting_attachments')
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
  const { error } = await supabase
    .from('voc_meeting_attachments')
    .delete()
    .eq('id', attachId);
  if (error) throw error;
}
