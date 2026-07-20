import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type {
  VocMeeting,
  VocMeetingCreate,
  VocMeetingUpdate,
} from '../lib/types';

// BE 계층: voc_meetings 의 DB 접근을 여기서만 소유한다. (route handler 만 호출)
//
// lu_* 룩업은 lookup 스키마로 분리됐고, PostgREST(14)는 스키마 경계를 넘는
// 임베드를 지원하지 않는다(부모 voc_meetings 는 public). 따라서 미팅은 단독으로
// 조회하고, 룩업 이름은 lookup 스키마에서 따로 읽어 코드→이름 맵으로 합친다.
// (voc_meeting_attachments 는 public 이라 그대로 임베드 가능)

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
  attachments: VocMeeting['attachments'];
};

const SELECT_QUERY = `
  *,
  attachments:voc_meeting_attachments(*)
`;

interface LookupNames {
  businessTypes: Map<string, string>;
  customers: Map<string, string>;
  customerLines: Map<string, string>;
  countries: Map<string, string | null>;
}

type ServiceClient = ReturnType<typeof createServiceClient>;

async function loadLookupNames(supabase: ServiceClient): Promise<LookupNames> {
  const lookup = supabase.schema('lookup');
  const [bt, cust, line, country] = await Promise.all([
    lookup.from('lu_business_types').select('code, name'),
    lookup.from('lu_customers').select('code, name'),
    lookup.from('lu_customer_lines').select('code, name'),
    lookup.from('lu_countries').select('code, name_ko'),
  ]);
  const firstError = bt.error ?? cust.error ?? line.error ?? country.error;
  if (firstError) throw firstError;

  const toMap = (rows: any[], valueKey: string) =>
    new Map((rows ?? []).map((r: any) => [r.code, r[valueKey]] as [string, string]));

  return {
    businessTypes: toMap(bt.data, 'name'),
    customers: toMap(cust.data, 'name'),
    customerLines: toMap(line.data, 'name'),
    countries: toMap(country.data, 'name_ko'),
  };
}

function flattenMeeting(raw: RawMeeting, names: LookupNames): VocMeeting {
  return {
    ...raw,
    business_type_name: raw.business_type_code
      ? names.businessTypes.get(raw.business_type_code) ?? null
      : null,
    customer_name: raw.customer_code
      ? names.customers.get(raw.customer_code) ?? null
      : null,
    customer_line_name: raw.customer_line_code
      ? names.customerLines.get(raw.customer_line_code) ?? null
      : null,
    country_name: raw.country_code
      ? names.countries.get(raw.country_code) ?? null
      : null,
    attachments: raw.attachments ?? [],
  };
}

export async function listMeetings(): Promise<VocMeeting[]> {
  const supabase = createServiceClient();
  const [meetings, names] = await Promise.all([
    supabase.from(TABLE).select(SELECT_QUERY).order('meeting_date', { ascending: false }),
    loadLookupNames(supabase),
  ]);
  if (meetings.error) throw meetings.error;
  return ((meetings.data ?? []) as unknown as RawMeeting[]).map((raw) =>
    flattenMeeting(raw, names),
  );
}

export async function getMeeting(id: string): Promise<VocMeeting> {
  const supabase = createServiceClient();
  const [meeting, names] = await Promise.all([
    supabase.from(TABLE).select(SELECT_QUERY).eq('id', id).single(),
    loadLookupNames(supabase),
  ]);
  if (meeting.error) throw meeting.error;
  return flattenMeeting(meeting.data as unknown as RawMeeting, names);
}

export async function insertMeeting(input: VocMeetingCreate): Promise<VocMeeting> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .insert(input)
    .select(SELECT_QUERY)
    .single();
  if (error) throw error;
  const names = await loadLookupNames(supabase);
  return flattenMeeting(data as unknown as RawMeeting, names);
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
  const names = await loadLookupNames(supabase);
  return flattenMeeting(data as unknown as RawMeeting, names);
}

export async function removeMeeting(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw error;
}
