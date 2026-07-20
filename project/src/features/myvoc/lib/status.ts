'use client';

import type { MeetingStatus, VocMeeting } from './types';

export const isCompleted = (s: MeetingStatus) =>
  s === '완료' || s === 'Completed' || s === 'Cancelled';

export const isUpcoming = (s: MeetingStatus) => !isCompleted(s);

// 상태 뱃지 스타일 (shadcn badge variant 대신 className 직접 지정)
export const STATUS_CLASS: Record<MeetingStatus, string> = {
  '예정':      'bg-blue-100 text-blue-700',
  '완료':      'bg-green-100 text-green-700',
  'Completed': 'bg-green-100 text-green-700',
  'Follow-up': 'bg-indigo-100 text-indigo-700',
  'Cancelled': 'bg-gray-100 text-gray-600',
};

export const STATUS_LABEL: Record<MeetingStatus, string> = {
  '예정':      '예정',
  '완료':      '완료',
  'Completed': '완료',
  'Follow-up': '후속 대응',
  'Cancelled': '취소',
};

// 달력 범례
export const CALENDAR_LEGEND: {
  label: string;
  swatch: string;
  statuses: MeetingStatus[];
}[] = [
  { label: '예정',      swatch: 'bg-blue-100',   statuses: ['예정'] },
  { label: '완료',      swatch: 'bg-green-100',  statuses: ['완료', 'Completed'] },
  { label: '후속 대응', swatch: 'bg-indigo-100', statuses: ['Follow-up'] },
  { label: '취소',      swatch: 'bg-gray-200',   statuses: ['Cancelled'] },
];

// 시리즈 맵 (후속 미팅 N차 배지)
export interface SeriesInfo {
  seq: number;
  total: number;
}

export function buildSeriesMap(meetings: VocMeeting[]): Map<string, SeriesInfo> {
  const groups = new Map<string, VocMeeting[]>();
  for (const m of meetings) {
    if (!m.series_id) continue;
    const arr = groups.get(m.series_id) ?? [];
    arr.push(m);
    groups.set(m.series_id, arr);
  }
  const result = new Map<string, SeriesInfo>();
  Array.from(groups.values()).forEach((arr) => {
    if (arr.length < 2) return;
    arr.sort((a, b) => a.meeting_date.localeCompare(b.meeting_date));
    arr.forEach((m, i) => {
      if (i === 0) return;
      result.set(m.id, { seq: i, total: arr.length - 1 });
    });
  });
  return result;
}
