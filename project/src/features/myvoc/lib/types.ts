'use client';

// ─── 미팅 상태 ────────────────────────────────────────────────────────
export type MeetingStatus =
  | '예정'
  | '완료'
  | 'Completed'
  | 'Follow-up'
  | 'Cancelled';

// ─── 첨부 파일 ────────────────────────────────────────────────────────
export interface VocAttachment {
  id: string;
  meeting_id: string;
  stage: 'pre' | 'result';
  file_name: string;
  file_path: string;
  file_size?: number;
  mime_type?: string;
  uploaded_at: string;
}

// ─── 미팅 (DB row + 조인된 코드-이름 매핑) ────────────────────────────
export interface VocMeeting {
  id: string;
  title: string;
  meeting_date: string;
  // lu_ FK 코드
  business_type_code: string | null;
  customer_code: string | null;
  customer_line_code: string | null;
  country_code: string | null;
  // 텍스트 필드
  meeting_type: string | null;
  location: string | null;
  created_by: string | null;
  customer_contact: string | null;
  purpose: string | null;
  result: string | null;
  action_items: string | null;
  memo: string | null;
  next_meeting_date: string | null;
  status: MeetingStatus;
  series_id: string | null;
  created_at: string;
  updated_at: string;
  // 조인 (조회 시 채움)
  attachments?: VocAttachment[];
  // 조인된 lu_ 이름 (api.ts 에서 flatten)
  business_type_name?: string | null;
  customer_name?: string | null;
  customer_line_name?: string | null;
  country_name?: string | null;
}

// ─── 생성/수정 입력 ────────────────────────────────────────────────────
export interface VocMeetingCreate {
  title: string;
  meeting_date: string;
  business_type_code?: string | null;
  customer_code?: string | null;
  customer_line_code?: string | null;
  country_code?: string | null;
  meeting_type?: string | null;
  location?: string | null;
  created_by?: string | null;
  customer_contact?: string | null;
  purpose?: string | null;
  memo?: string | null;
  status?: MeetingStatus;
  series_id?: string | null;
}

export type VocMeetingUpdate = Partial<VocMeetingCreate>;

export interface VocMeetingResult {
  result?: string | null;
  action_items?: string | null;
  next_meeting_date?: string | null;
  memo?: string | null;
  status?: MeetingStatus;
}

// ─── 통계 ─────────────────────────────────────────────────────────────
export interface VocSummaryStats {
  total: number;
  scheduled: number;
  completed: number;
  completion_rate: number;
}

// ─── 룩업 ─────────────────────────────────────────────────────────────
export interface BusinessType {
  code: string;
  name: string;
}

export interface LuCustomer {
  code: string;
  name: string;
  country_code: string | null;
}

export interface LuCustomerLine {
  code: string;
  name: string;
  customer_code: string;
}
