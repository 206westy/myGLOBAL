'use client';

import type { MeetingStatus } from '../lib/types';

export const MEETING_TYPES = [
  '신규 고객',
  '기술 논의',
  '문제/불량 대응',
  '후속 미팅',
  '평가/인증',
  '교육',
  '사업/영업 논의',
] as const;

export type MeetingType = (typeof MEETING_TYPES)[number];

export const ALL_STATUSES: MeetingStatus[] = [
  '예정',
  '완료',
  'Completed',
  'Follow-up',
  'Cancelled',
];

export const RESULT_STATUSES: MeetingStatus[] = ['완료', 'Completed', 'Follow-up', 'Cancelled'];
