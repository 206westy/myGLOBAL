'use client';

import type { VocMeeting } from './types';
import { isCompleted, isUpcoming } from './status';

export type PeriodKey = 'all' | 'last3m' | 'last6m' | 'last1y' | 'custom';

export interface FilterState {
  countryCode?: string | null;
  businessTypeCode?: string | null;
  customerCode?: string | null;
  customerLineCode?: string | null;
  meetingTypes: string[];
  period: PeriodKey;
  customStart?: string;
  customEnd?: string;
}

export const DEFAULT_FILTER: FilterState = {
  countryCode: null,
  businessTypeCode: null,
  customerCode: null,
  customerLineCode: null,
  meetingTypes: [],
  period: 'all',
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
  if (f.countryCode)      r = r.filter((m) => m.country_code       === f.countryCode);
  if (f.businessTypeCode) r = r.filter((m) => m.business_type_code === f.businessTypeCode);
  if (f.customerCode)     r = r.filter((m) => m.customer_code      === f.customerCode);
  if (f.customerLineCode) r = r.filter((m) => m.customer_line_code === f.customerLineCode);
  if (f.meetingTypes?.length)
    r = r.filter((m) => f.meetingTypes.includes(m.meeting_type ?? ''));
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

// Analytics KPI 전용 — 취소를 완료에서 제외하고 미결·이번 달 지표를 포함한다.
// (aggSummary 는 overview·meeting-list 가 기존 의미로 사용하므로 건드리지 않는다)
export function aggAnalyticsSummary(meetings: VocMeeting[]) {
  const total     = meetings.length;
  const completed = meetings.filter((m) => m.status === '완료' || m.status === 'Completed').length;
  const cancelled = meetings.filter((m) => m.status === 'Cancelled').length;
  const pending   = meetings.filter((m) => m.status === 'Follow-up').length;
  const scheduled = total - completed - cancelled - pending;

  const now = new Date();
  const thisMonth = now.toISOString().slice(0, 7);
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  const countInMonth = (month: string) =>
    meetings.filter((m) => String(m.meeting_date ?? '').slice(0, 7) === month).length;
  const thisMonthCount = countInMonth(thisMonth);
  const prevMonthCount = countInMonth(prevMonth);

  return {
    total,
    completed,
    scheduled,
    cancelled,
    pending,
    completion_rate:
      total - cancelled > 0 ? Math.round((completed / (total - cancelled)) * 1000) / 10 : 0,
    thisMonthCount,
    momRate:
      prevMonthCount > 0
        ? Math.round(((thisMonthCount - prevMonthCount) / prevMonthCount) * 100)
        : null,
  };
}

export function aggCustomerMonthHeatmap(meetings: VocMeeting[]) {
  const rows: Record<string, Record<string, number>> = {};
  const monthSet = new Set<string>();
  meetings.forEach((m) => {
    const customer = m.customer_name ?? m.customer_code;
    if (!customer || !m.meeting_date) return;
    const month = String(m.meeting_date).slice(0, 7);
    monthSet.add(month);
    if (!rows[customer]) rows[customer] = {};
    rows[customer][month] = (rows[customer][month] || 0) + 1;
  });
  const months = Array.from(monthSet).sort();
  const customers = Object.entries(rows)
    .map(([customer, cells]) => ({
      customer,
      cells,
      total: Object.values(cells).reduce((a, b) => a + b, 0),
    }))
    .sort((a, b) => b.total - a.total);
  const max = customers.reduce(
    (acc, r) => Math.max(acc, ...Object.values(r.cells)),
    0,
  );
  return { months, customers, max };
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

// 취소를 예정/완료와 분리해 월별로 집계한다 (스택 차트용).
export function aggByMonthlyStatus(meetings: VocMeeting[]) {
  const c: Record<string, { scheduled: number; completed: number; cancelled: number }> = {};
  meetings.forEach((m) => {
    if (!m.meeting_date) return;
    const k = String(m.meeting_date).slice(0, 7);
    if (!c[k]) c[k] = { scheduled: 0, completed: 0, cancelled: 0 };
    if (m.status === 'Cancelled') c[k].cancelled++;
    else if (m.status === '완료' || m.status === 'Completed') c[k].completed++;
    else c[k].scheduled++;
  });
  return Object.entries(c)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v, total: v.scheduled + v.completed + v.cancelled }));
}
