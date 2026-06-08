import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  VocMeeting,
  VocMeetingCreate,
  VocMeetingUpdate,
} from '../lib/types';

// BE 계층: voc_meetings 의 DB 접근을 여기서만 소유한다. (route handler 만 호출)

const TABLE = 'voc_meetings';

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
  attachments: VocMeeting['attachments'];
};

function flattenMeeting(raw: RawMeeting): VocMeeting {
  return {
    ...raw,
    business_type_name: raw.business_type?.name ?? null,
    customer_name: raw.customer?.name ?? null,
    customer_line_name: raw.customer_line?.name ?? null,
    country_name: raw.country?.name_ko ?? null,
    attachments: raw.attachments ?? [],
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

export async function listMeetings(): Promise<VocMeeting[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_QUERY)
    .order('meeting_date', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as RawMeeting[]).map(flattenMeeting);
}

export async function getMeeting(id: string): Promise<VocMeeting> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select(SELECT_QUERY)
    .eq('id', id)
    .single();
  if (error) throw error;
  return flattenMeeting(data as unknown as RawMeeting);
}

export async function insertMeeting(input: VocMeetingCreate): Promise<VocMeeting> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select(SELECT_QUERY)
    .single();
  if (error) throw error;
  return flattenMeeting(data as unknown as RawMeeting);
}

export async function patchMeeting(
  id: string,
  input: VocMeetingUpdate,
): Promise<VocMeeting> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .update(input)
    .eq('id', id)
    .select(SELECT_QUERY)
    .single();
  if (error) throw error;
  return flattenMeeting(data as unknown as RawMeeting);
}

export async function removeMeeting(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}
