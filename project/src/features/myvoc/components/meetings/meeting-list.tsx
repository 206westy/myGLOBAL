'use client';

import { useState, useMemo, Fragment, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Paperclip, Download, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useMeetings, useDeleteMeeting, useUpdateMeeting } from '../../hooks/use-meetings';
import {
  filterMeetings,
  aggSummary,
  DEFAULT_FILTER,
} from '../../lib/filters';
import { useVocFilterStore } from '../../hooks/use-voc-filter-store';
import { VocFilterBar } from '../shared/voc-filter-bar';
import {
  isCompleted,
  isUpcoming,
  buildSeriesMap,
  STATUS_CLASS,
  STATUS_LABEL,
  type SeriesInfo,
} from '../../lib/status';
import { MeetingFormDialog } from './meeting-form-dialog';
import { MeetingResultDialog } from './meeting-result-dialog';
import { MeetingDetailDialog } from './meeting-detail-dialog';
import { updateMeeting } from '../../api';
import { useQueryClient } from '@tanstack/react-query';
import { MEETINGS_KEY } from '../../hooks/use-meetings';
import type { VocMeeting } from '../../lib/types';

function formatMonth(ym: string) {
  try {
    return format(new Date(ym + '-01'), 'yyyy년 M월', { locale: ko });
  } catch {
    return ym;
  }
}

function fmtDate(d: string) {
  try { return format(new Date(d), 'yyyy.MM.dd'); } catch { return d; }
}

function todayStr() {
  return format(new Date(), 'yyyy-MM-dd');
}

function daysFromToday(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function groupByMonth(meetings: VocMeeting[]) {
  const groups: { month: string; items: VocMeeting[] }[] = [];
  for (const m of meetings) {
    const key = m.meeting_date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === key) last.items.push(m);
    else groups.push({ month: key, items: [m] });
  }
  return groups;
}

function OverdueBadge({ dateStr }: { dateStr: string }) {
  const d = Math.abs(daysFromToday(dateStr));
  return (
    <span className="ml-2 inline-flex items-center rounded-full bg-white border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-700">
      {d}일 지남
    </span>
  );
}

function ProximityBadge({ dateStr }: { dateStr: string }) {
  const d = daysFromToday(dateStr);
  if (d >= 0 && d <= 6) {
    const label = d === 0 ? '오늘' : d === 1 ? '내일' : `${d}일 후`;
    return (
      <span className="ml-2 inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
        {label}
      </span>
    );
  }
  if (d >= 7 && d <= 13) {
    return <span className="ml-2 text-[11px] font-medium text-muted-foreground">다음 주</span>;
  }
  return null;
}

// Excel 내보내기 (xlsx 동적 import)
async function exportExcel(meetings: VocMeeting[]) {
  const XLSX = await import('xlsx');
  const rows = meetings.map((m) => ({
    날짜:           m.meeting_date,
    제목:           m.title,
    상태:           m.status,
    'Business Type': m.business_type_name ?? m.business_type_code ?? '',
    미팅종류:       m.meeting_type ?? '',
    고객사:         m.customer_name ?? m.customer_code ?? '',
    라인:           m.customer_line_name ?? m.customer_line_code ?? '',
    국가:           m.country_name ?? m.country_code ?? '',
    담당자:         m.created_by ?? '',
    고객담당자:     m.customer_contact ?? '',
    장소:           m.location ?? '',
    목적:           m.purpose ?? '',
    메모:           m.memo ?? '',
    결과:           m.result ?? '',
    액션아이템:     m.action_items ?? '',
    다음미팅일정:   m.next_meeting_date ?? '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '미팅 목록');
  XLSX.writeFile(wb, `미팅_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

interface MeetingCardListProps {
  meetings: VocMeeting[];
  seriesMap: Map<string, SeriesInfo>;
  emptyMessage: string;
  onSelect: (m: VocMeeting) => void;
  onDelete: (m: VocMeeting) => void;
}

// 월별 그룹 카드 목록 — 완료·전체 탭 공용
function MeetingCardList({ meetings, seriesMap, emptyMessage, onSelect, onDelete }: MeetingCardListProps) {
  if (meetings.length === 0) {
    return <div className="py-16 text-center text-sm text-muted-foreground">{emptyMessage}</div>;
  }
  return (
    <div className="space-y-6">
      {groupByMonth(meetings).map(({ month, items }) => (
        <div key={month}>
          <div className="rounded-lg bg-muted/60 px-4 py-2.5 mb-3 flex items-center gap-2">
            <h3 className="text-sm font-bold text-foreground whitespace-nowrap">{formatMonth(month)}</h3>
            <span className="text-xs text-muted-foreground">{items.length}건</span>
          </div>
          <div className="space-y-2">
            {items.map((m) => {
              const si = seriesMap.get(m.id);
              const hasResult = !!(m.result || m.action_items);
              return (
                <div
                  key={m.id}
                  className={cn(
                    'rounded-xl bg-card border overflow-hidden cursor-pointer hover:bg-surface-container-low transition-colors',
                    hasResult
                      ? 'border-l-4 border-l-primary border-outline-variant/30'
                      : 'border-outline-variant/30',
                  )}
                  onClick={() => onSelect(m)}
                >
                  <div className="px-5 py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-foreground text-left">
                            {m.title}
                          </span>
                          {si && (
                            <span className="rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-xs font-medium">
                              {si.seq}차
                            </span>
                          )}
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-xs font-medium',
                              STATUS_CLASS[m.status] ?? 'bg-muted text-muted-foreground',
                            )}
                          >
                            {STATUS_LABEL[m.status] ?? m.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {fmtDate(m.meeting_date)}
                          {(m.customer_name ?? m.customer_code) && ` · ${m.customer_name ?? m.customer_code}`}
                          {(m.country_name ?? m.country_code) && ` · ${m.country_name ?? m.country_code}`}
                          {(m.business_type_name ?? m.business_type_code) && ` · ${m.business_type_name ?? m.business_type_code}`}
                          {m.meeting_type && ` · ${m.meeting_type}`}
                          {m.created_by && ` · ${m.created_by}`}
                          {!!m.attachments?.length && ` · 📎${m.attachments.length}`}
                        </p>
                        {m.result && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{m.result}</p>
                        )}
                        {m.next_meeting_date && (
                          <p className="text-xs text-primary mt-1 font-medium">
                            다음 미팅: {fmtDate(m.next_meeting_date)}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive shrink-0"
                        onClick={(e) => { e.stopPropagation(); onDelete(m); }}
                      >
                        삭제
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function MeetingList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: meetings = [], isLoading } = useMeetings();
  const qc = useQueryClient();
  const del = useDeleteMeeting();
  const upd = useUpdateMeeting();

  const tabParam = searchParams.get('tab');
  const tab = tabParam === 'completed' || tabParam === 'all' ? tabParam : 'upcoming';
  const { countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes } = useVocFilterStore();
  const filter = useMemo(
    () => ({ ...DEFAULT_FILTER, countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes }),
    [countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes],
  );
  const [keyword, setKeyword] = useState('');

  const [selected, setSelected]   = useState<VocMeeting | null>(null);

  // meetings 갱신 시 열려있는 상세 다이얼로그의 데이터도 최신으로 동기화
  useEffect(() => {
    if (!selected) return;
    const fresh = meetings.find((m) => m.id === selected.id);
    if (fresh) setSelected(fresh);
  }, [meetings]);
  const [showDetail, setShowDetail] = useState(false);
  const [showEdit, setShowEdit]     = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [resultMode, setResultMode] = useState<'create' | 'edit'>('create');
  const [followUpSeed, setFollowUpSeed] = useState<Partial<VocMeeting> | null>(null);
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const base = useMemo(() => {
    let r = filterMeetings(meetings, filter);
    if (keyword) {
      const kw = keyword.toLowerCase();
      r = r.filter(
        (m) =>
          m.title.toLowerCase().includes(kw) ||
          (m.purpose ?? '').toLowerCase().includes(kw) ||
          (m.customer_name ?? '').toLowerCase().includes(kw) ||
          (m.result ?? '').toLowerCase().includes(kw) ||
          (m.created_by ?? '').toLowerCase().includes(kw),
      );
    }
    return r;
  }, [meetings, filter, keyword]);

  const seriesMap = useMemo(() => buildSeriesMap(meetings), [meetings]);

  const today = todayStr();

  const upcoming = useMemo(
    () => base.filter((m) => isUpcoming(m.status)),
    [base],
  );

  const overdue = useMemo(
    () =>
      upcoming
        .filter((m) => m.meeting_date.slice(0, 10) < today)
        .sort((a, b) => b.meeting_date.localeCompare(a.meeting_date)),
    [upcoming, today],
  );

  const future = useMemo(
    () =>
      upcoming
        .filter((m) => m.meeting_date.slice(0, 10) >= today)
        .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date)),
    [upcoming, today],
  );

  const futureByMonth = useMemo(() => groupByMonth(future), [future]);

  const completed = useMemo(
    () =>
      base
        .filter((m) => isCompleted(m.status))
        .sort((a, b) => b.meeting_date.localeCompare(a.meeting_date)),
    [base],
  );

  const allSorted = useMemo(
    () => [...base].sort((a, b) => b.meeting_date.localeCompare(a.meeting_date)),
    [base],
  );

  async function handleDelete(m: VocMeeting) {
    if (!confirm(`"${m.title}" 미팅을 삭제할까요?`)) return;
    del.mutate(m.id);
    setShowDetail(false);
  }

  async function handleReopen(m: VocMeeting) {
    if (!confirm(`"${m.title}" 미팅을 예정 상태로 재오픈할까요?`)) return;
    upd.mutate({ id: m.id, input: { status: '예정' } });
    setShowDetail(false);
  }

  async function startFollowUp(src: VocMeeting) {
    const sid = src.series_id ?? crypto.randomUUID();
    if (!src.series_id) {
      await updateMeeting(src.id, { series_id: sid });
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
    }
    setFollowUpSeed({
      series_id:          sid,
      country_code:       src.country_code,
      business_type_code: src.business_type_code,
      customer_code:      src.customer_code,
      customer_line_code: src.customer_line_code,
      location:           src.location,
      created_by:         src.created_by,
      customer_contact:   src.customer_contact,
      title:              src.title,
      meeting_type:       '후속 미팅',
    });
    setShowDetail(false);
    setTimeout(() => setShowFollowUp(true), 300);
  }

  const toggle = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">로딩 중...</div>;
  }

  const currentList =
    tab === 'upcoming' ? upcoming : tab === 'completed' ? completed : allSorted;

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold text-foreground">Meetings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">고객 미팅 목록</p>
        </div>
        <Button onClick={() => router.push('/workspace/myvoc/meetings/new')}>미팅 등록</Button>
      </header>

      {/* 필터 */}
      <VocFilterBar />

      {/* 탭 */}
      <Tabs value={tab} onValueChange={(v) => router.push(`/workspace/myvoc/meetings?tab=${v}`)}>
        <TabsList className="h-auto gap-1 rounded-full border border-outline-variant/30 bg-surface-container-low p-1">
          <TabsTrigger
            value="upcoming"
            className="rounded-full px-4 py-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm data-[state=active]:font-semibold data-[state=inactive]:text-muted-foreground"
          >
            예정 ({upcoming.length})
          </TabsTrigger>
          <TabsTrigger
            value="completed"
            className="rounded-full px-4 py-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm data-[state=active]:font-semibold data-[state=inactive]:text-muted-foreground"
          >
            완료 ({completed.length})
          </TabsTrigger>
          <TabsTrigger
            value="all"
            className="rounded-full px-4 py-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm data-[state=active]:font-semibold data-[state=inactive]:text-muted-foreground"
          >
            전체 ({allSorted.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* 검색 + 내보내기 */}
      <div className="flex items-center gap-3 flex-wrap">
        <Input
          className="w-64"
          placeholder="제목·고객사·결과·담당자 검색..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <span className="text-xs text-muted-foreground ml-auto">{currentList.length}건</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => exportExcel(base)}
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Excel 내보내기
        </Button>
      </div>

      {/* 예정 탭 — 테이블 */}
      {tab === 'upcoming' && (
        <div className="rounded-xl border border-outline-variant/30 bg-card shadow-sm overflow-hidden">
          {upcoming.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">예정된 미팅이 없습니다.</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>날짜</TableHead>
                    <TableHead>고객사</TableHead>
                    <TableHead>국적</TableHead>
                    <TableHead>제목</TableHead>
                    <TableHead>BT</TableHead>
                    <TableHead>미팅 종류</TableHead>
                    <TableHead>담당자</TableHead>
                    <TableHead>상태</TableHead>
                    <TableHead>액션</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>

                  {/* ── 지난 예정 섹션 (date < today) ── */}
                  {overdue.length > 0 && (
                    <Fragment key="__overdue__">
                      <TableRow>
                        <TableCell colSpan={9} className="bg-amber-50 border-y border-amber-200 px-4 py-2.5">
                          <span className="text-sm font-bold text-amber-700 inline-flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            지난 예정
                          </span>
                          <span className="text-xs text-amber-600 font-medium ml-2">{overdue.length}건 · 미처리</span>
                        </TableCell>
                      </TableRow>
                      {overdue.map((m) => {
                        const si = seriesMap.get(m.id);
                        const hasAttach = !!m.attachments?.length;
                        const expanded = expandedIds.has(m.id);
                        const hasResult = !!(m.result || m.action_items);
                        return (
                          <Fragment key={m.id}>
                            <TableRow
                              className="bg-amber-50 border-l-[3px] border-l-amber-500 hover:bg-amber-100/60 cursor-pointer transition-colors"
                              onClick={() => { setSelected(m); setShowDetail(true); }}
                            >
                              <TableCell className="whitespace-nowrap text-muted-foreground">
                                <span className="inline-flex items-center flex-wrap gap-1">
                                  {fmtDate(m.meeting_date)}
                                  <OverdueBadge dateStr={m.meeting_date} />
                                </span>
                              </TableCell>
                              <TableCell className="font-medium text-gray-900 whitespace-nowrap">{m.customer_name ?? m.customer_code ?? '-'}</TableCell>
                              <TableCell className="text-muted-foreground text-xs font-mono">{m.country_code ?? '-'}</TableCell>
                              <TableCell>
                                <button
                                  className="text-left text-foreground hover:text-primary"
                                  onClick={(e) => { e.stopPropagation(); setSelected(m); setShowDetail(true); }}
                                >
                                  {si && (
                                    <span className="mr-1 rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-xs font-medium">
                                      {si.seq}차
                                    </span>
                                  )}
                                  {m.title}
                                </button>
                                {hasAttach && (
                                  <button
                                    className="ml-1.5 text-xs text-muted-foreground hover:text-primary"
                                    onClick={(e) => { e.stopPropagation(); toggle(m.id); }}
                                  >
                                    <Paperclip className="inline h-3.5 w-3.5 mr-0.5" />
                                    {m.attachments!.length}
                                    {expanded ? <ChevronUp className="inline h-3 w-3" /> : <ChevronDown className="inline h-3 w-3" />}
                                  </button>
                                )}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{m.business_type_name ?? m.business_type_code ?? '-'}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-pre-line">{(m.meeting_type ?? '-').replace('문제/불량 대응', '문제/불량\n대응')}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">{m.created_by ?? '-'}</TableCell>
                              <TableCell>
                                <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', STATUS_CLASS[m.status] ?? 'bg-muted text-muted-foreground')}>
                                  {STATUS_LABEL[m.status] ?? m.status}
                                </span>
                              </TableCell>
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="sm" onClick={() => { setSelected(m); setShowEdit(true); }}>수정</Button>
                                  <Button
                                    variant={hasResult ? 'ghost' : 'outline'}
                                    size="sm"
                                    onClick={() => { setSelected(m); setResultMode(hasResult ? 'edit' : 'create'); setShowResult(true); }}
                                  >
                                    {hasResult ? '결과 수정' : '결과 입력'}
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                            {expanded && hasAttach && (
                              <TableRow className="bg-amber-50/50">
                                <TableCell colSpan={9} className="py-2 px-8">
                                  <div className="flex flex-wrap gap-3">
                                    {m.attachments!.map((a) => (
                                      <a key={a.id} href={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/voc-attachments/${a.file_path}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline">
                                        <Paperclip className="h-3 w-3" />{a.file_name}
                                      </a>
                                    ))}
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </Fragment>
                        );
                      })}
                    </Fragment>
                  )}

                  {/* ── 다가오는 미팅 구분선 ── */}
                  {overdue.length > 0 && future.length > 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="bg-muted/40 border-y border-outline-variant/30 px-4 py-2">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">다가오는 미팅</span>
                      </TableCell>
                    </TableRow>
                  )}

                  {/* ── 다가오는 미팅 (date >= today, 월별 오름차순) ── */}
                  {futureByMonth.map(({ month, items }) => (
                    <Fragment key={month}>
                      <TableRow>
                        <TableCell colSpan={9} className="bg-muted/60 border-y border-outline-variant/20 py-2.5 px-4 font-bold text-sm text-foreground">
                          {formatMonth(month)}
                          <span className="ml-2 text-xs text-muted-foreground font-normal">{items.length}건</span>
                        </TableCell>
                      </TableRow>
                      {items.map((m) => {
                        const si = seriesMap.get(m.id);
                        const hasAttach = !!m.attachments?.length;
                        const expanded = expandedIds.has(m.id);
                        const hasResult = !!(m.result || m.action_items);
                        return (
                          <Fragment key={m.id}>
                            <TableRow
                              className="hover:bg-surface-container-low cursor-pointer transition-colors"
                              onClick={() => { setSelected(m); setShowDetail(true); }}
                            >
                              <TableCell className="whitespace-nowrap text-muted-foreground">
                                <span className="inline-flex items-center flex-wrap gap-1">
                                  {fmtDate(m.meeting_date)}
                                  <ProximityBadge dateStr={m.meeting_date} />
                                </span>
                              </TableCell>
                              <TableCell className="font-medium whitespace-nowrap">{m.customer_name ?? m.customer_code ?? '-'}</TableCell>
                              <TableCell className="text-muted-foreground text-xs font-mono">{m.country_code ?? '-'}</TableCell>
                              <TableCell>
                                <button
                                  className="text-left text-foreground hover:text-primary"
                                  onClick={(e) => { e.stopPropagation(); setSelected(m); setShowDetail(true); }}
                                >
                                  {si && (
                                    <span className="mr-1 rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-xs font-medium">
                                      {si.seq}차
                                    </span>
                                  )}
                                  {m.title}
                                </button>
                                {hasAttach && (
                                  <button
                                    className="ml-1.5 text-xs text-muted-foreground hover:text-primary"
                                    onClick={(e) => { e.stopPropagation(); toggle(m.id); }}
                                  >
                                    <Paperclip className="inline h-3.5 w-3.5 mr-0.5" />
                                    {m.attachments!.length}
                                    {expanded ? <ChevronUp className="inline h-3 w-3" /> : <ChevronDown className="inline h-3 w-3" />}
                                  </button>
                                )}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{m.business_type_name ?? m.business_type_code ?? '-'}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-pre-line">{(m.meeting_type ?? '-').replace('문제/불량 대응', '문제/불량\n대응')}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">{m.created_by ?? '-'}</TableCell>
                              <TableCell>
                                <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', STATUS_CLASS[m.status] ?? 'bg-muted text-muted-foreground')}>
                                  {STATUS_LABEL[m.status] ?? m.status}
                                </span>
                              </TableCell>
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="sm" onClick={() => { setSelected(m); setShowEdit(true); }}>수정</Button>
                                  <Button
                                    variant={hasResult ? 'ghost' : 'outline'}
                                    size="sm"
                                    onClick={() => { setSelected(m); setResultMode(hasResult ? 'edit' : 'create'); setShowResult(true); }}
                                  >
                                    {hasResult ? '결과 수정' : '결과 입력'}
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                            {expanded && hasAttach && (
                              <TableRow className="bg-surface-container-low/50">
                                <TableCell colSpan={9} className="py-2 px-8">
                                  <div className="flex flex-wrap gap-3">
                                    {m.attachments!.map((a) => (
                                      <a key={a.id} href={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/voc-attachments/${a.file_path}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline">
                                        <Paperclip className="h-3 w-3" />{a.file_name}
                                      </a>
                                    ))}
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </Fragment>
                        );
                      })}
                    </Fragment>
                  ))}

                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {/* 완료 탭 — 카드 */}
      {tab === 'completed' && (
        <MeetingCardList
          meetings={completed}
          seriesMap={seriesMap}
          emptyMessage="완료된 미팅이 없습니다."
          onSelect={(m) => { setSelected(m); setShowDetail(true); }}
          onDelete={handleDelete}
        />
      )}

      {/* 전체 탭 — 예정·완료 통합 타임라인 (최신순) */}
      {tab === 'all' && (
        <MeetingCardList
          meetings={allSorted}
          seriesMap={seriesMap}
          emptyMessage="미팅이 없습니다."
          onSelect={(m) => { setSelected(m); setShowDetail(true); }}
          onDelete={handleDelete}
        />
      )}

      {/* 다이얼로그들 */}
      <MeetingDetailDialog
        open={showDetail}
        onClose={() => setShowDetail(false)}
        meeting={selected}
        onEdit={() => { setShowDetail(false); setShowEdit(true); }}
        onResult={() => {
          const mode = selected && (selected.result || selected.action_items) ? 'edit' : 'create';
          setResultMode(mode);
          setShowDetail(false);
          setShowResult(true);
        }}
        onReopen={() => selected && handleReopen(selected)}
        onDelete={() => selected && handleDelete(selected)}
        onFollowUp={() => selected && startFollowUp(selected)}
        seriesMeetings={
          selected?.series_id
            ? meetings
                .filter((m) => m.series_id === selected.series_id)
                .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date))
            : []
        }
        onSelectMeeting={setSelected}
      />
      <MeetingFormDialog
        open={showEdit}
        onClose={() => setShowEdit(false)}
        meeting={selected}
      />
      <MeetingResultDialog
        open={showResult}
        onClose={() => setShowResult(false)}
        meeting={selected}
        mode={resultMode}
      />
      <MeetingFormDialog
        open={showFollowUp}
        onClose={() => { setShowFollowUp(false); setFollowUpSeed(null); }}
        seed={followUpSeed as any}
      />
    </div>
  );
}
