'use client';

import type { VocMeeting } from './types';
import { isCompleted, isUpcoming } from './status';

export type PeriodKey = 'all' | 'last3m' | 'last6m' | 'last1y' | 'custom';

export interface FilterState {
  businessTypes: string[]; // business_type_code[]
  meetingTypes: string[];
  period: PeriodKey;
  customStart?: string;
  customEnd?: string;
  customerCodes?: string[];
  customerLineCodes?: string[];
  countryCodes?: string[];
}

export const DEFAULT_FILTER: FilterState = {
  businessTypes: [],
  meetingTypes: [],
  period: 'all',
  customerCodes: [],
  customerLineCodes: [],
  countryCodes: [],
};

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: 'all',    label: '전체' },
  { key: 'last3m', label: '최근 3개월' },
  { key: 'last6m', label: '최근 6개월' },
  { key: 'last1y', label: '최근 1년' },
  { key: 'custom', label: '직접 선택' },
];

export function dateRangeOf(f: FilterState): { start?: string; end?: string } {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  if (f.period === 'all') return {};
  if (f.period === 'custom') return { start: f.customStart, end: f.customEnd };
  const d = new Date(now);
  if (f.period === 'last3m') d.setMonth(d.getMonth() - 3);
  if (f.period === 'last6m') d.setMonth(d.getMonth() - 6);
  if (f.period === 'last1y') d.setFullYear(d.getFullYear() - 1);
  return { start: d.toISOString().slice(0, 10), end: today };
}

export function filterMeetings(meetings: VocMeeting[], f: FilterState): VocMeeting[] {
  let r = Array.isArray(meetings) ? meetings : [];
  if (f.businessTypes?.length)
    r = r.filter((m) => f.businessTypes.includes(m.business_type_code ?? ''));
  if (f.meetingTypes?.length)
    r = r.filter((m) => f.meetingTypes.includes(m.meeting_type ?? ''));
  if (f.customerCodes?.length)
    r = r.filter((m) => f.customerCodes!.includes(m.customer_code ?? ''));
  if (f.customerLineCodes?.length)
    r = r.filter((m) => f.customerLineCodes!.includes(m.customer_line_code ?? ''));
  if (f.countryCodes?.length)
    r = r.filter((m) => f.countryCodes!.includes(m.country_code ?? ''));
  if (f.period !== 'all') {
    const { start, end } = dateRangeOf(f);
    if (start) r = r.filter((m) => m.meeting_date >= start);
    if (end)   r = r.filter((m) => m.meeting_date <= end);
  }
  return r;
}

// ─── 집계 ────────────────────────────────────────────────────────────

export function aggSummary(meetings: VocMeeting[]) {
  const total     = meetings.length;
  const completed = meetings.filter((m) => isCompleted(m.status)).length;
  const scheduled = meetings.filter((m) => isUpcoming(m.status)).length;
  return {
    total,
    completed,
    scheduled,
    completion_rate: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
  };
}

export function aggByBusinessType(meetings: VocMeeting[]) {
  const c: Record<string, number> = {};
  meetings.forEach((m) => {
    const k = m.business_type_name ?? m.business_type_code ?? '미분류';
    c[k] = (c[k] || 0) + 1;
  });
  return Object.entries(c).map(([model, count]) => ({ model, count }));
}

export function aggByMonthly(meetings: VocMeeting[]) {
  const c: Record<string, number> = {};
  meetings.forEach((m) => {
    if (m.meeting_date) {
      const k = String(m.meeting_date).slice(0, 7);
      c[k] = (c[k] || 0) + 1;
    }
  });
  return Object.entries(c)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
}

export function aggByCustomer(meetings: VocMeeting[]) {
  const c: Record<string, number> = {};
  meetings.forEach((m) => {
    const n = m.customer_name ?? m.customer_code;
    if (n) c[n] = (c[n] || 0) + 1;
  });
  return Object.entries(c)
    .sort(([, a], [, b]) => b - a)
    .map(([customer, count]) => ({ customer, count }));
}

export function aggByCountry(meetings: VocMeeting[]) {
  const c: Record<string, number> = {};
  meetings.forEach((m) => {
    const k = m.country_name ?? m.country_code;
    if (k) c[k] = (c[k] || 0) + 1;
  });
  return Object.entries(c)
    .sort(([, a], [, b]) => b - a)
    .map(([country, count]) => ({ country, count }));
}

export function aggByMeetingType(meetings: VocMeeting[]) {
  const c: Record<string, number> = {};
  meetings.forEach((m) => {
    if (m.meeting_type) c[m.meeting_type] = (c[m.meeting_type] || 0) + 1;
  });
  return Object.entries(c).map(([type, count]) => ({ type, count }));
}

export function aggByLine(meetings: VocMeeting[]) {
  const c: Record<string, { problem: number; others: number }> = {};
  meetings.forEach((m) => {
    const line = m.customer_line_name ?? m.customer_line_code;
    if (!line) return;
    if (!c[line]) c[line] = { problem: 0, others: 0 };
    if (m.meeting_type === '문제/불량 대응') c[line].problem++;
    else c[line].others++;
  });
  return Object.entries(c)
    .map(([line, v]) => ({ line, ...v, total: v.problem + v.others }))
    .sort((a, b) => b.total - a.total);
}

export function aggFollowupRate(meetings: VocMeeting[]) {
  const byCustomer: Record<string, VocMeeting[]> = {};
  meetings.forEach((m) => {
    const name = m.customer_name ?? m.customer_code;
    if (!name) return;
    if (!byCustomer[name]) byCustomer[name] = [];
    byCustomer[name].push(m);
  });
  return Object.entries(byCustomer)
    .map(([customer, ms]) => {
      const seriesGroups: Record<string, VocMeeting[]> = {};
      let standalone = 0;
      ms.forEach((m) => {
        if (m.series_id) {
          if (!seriesGroups[m.series_id]) seriesGroups[m.series_id] = [];
          seriesGroups[m.series_id].push(m);
        } else {
          standalone++;
        }
      });
      const seriesValues = Object.values(seriesGroups);
      const totalAgendas = standalone + seriesValues.length;
      const followupAgendas = seriesValues.filter((g) => g.length >= 2).length;
      const rate = totalAgendas > 0 ? Math.round((followupAgendas / totalAgendas) * 100) : 0;
      return { customer, rate, followup: followupAgendas, total: totalAgendas };
    })
    .filter((d) => d.total >= 1)
    .sort((a, b) => b.rate - a.rate);
}

export function aggByMonthlyStatus(meetings: VocMeeting[]) {
  const c: Record<string, { scheduled: number; completed: number }> = {};
  meetings.forEach((m) => {
    if (!m.meeting_date) return;
    const k = String(m.meeting_date).slice(0, 7);
    if (!c[k]) c[k] = { scheduled: 0, completed: 0 };
    if (isCompleted(m.status)) c[k].completed++;
    else c[k].scheduled++;
  });
  return Object.entries(c)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v }));
}
