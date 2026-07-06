'use client';

import { useState, useMemo, Fragment } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Paperclip, ChevronDown, ChevronUp } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useMeetings } from '../../hooks/use-meetings';
import { filterMeetings, aggSummary, DEFAULT_FILTER } from '../../lib/filters';
import { useVocFilterStore } from '../../hooks/use-voc-filter-store';
import { VocFilterBar } from '../shared/voc-filter-bar';
import { isUpcoming, buildSeriesMap, STATUS_CLASS, STATUS_LABEL } from '../../lib/status';
import { StatCard } from './stat-card';
import { VocCalendar } from './voc-calendar';
import { MeetingFormDialog } from '../meetings/meeting-form-dialog';
import { MeetingResultDialog } from '../meetings/meeting-result-dialog';
import { MeetingDetailDialog } from '../meetings/meeting-detail-dialog';
import type { VocMeeting } from '../../lib/types';
import { updateMeeting } from '../../api';
import { useQueryClient } from '@tanstack/react-query';
import { MEETINGS_KEY } from '../../hooks/use-meetings';

export function OverviewPanel() {
  const { data: meetings = [], isLoading } = useMeetings();
  const qc = useQueryClient();

  const { countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes } = useVocFilterStore();
  const filter = useMemo(
    () => ({ ...DEFAULT_FILTER, countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes }),
    [countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes],
  );

  const [detailM,  setDetailM]  = useState<VocMeeting | null>(null);
  const [resultM,  setResultM]  = useState<VocMeeting | null>(null);
  const [editM,    setEditM]    = useState<VocMeeting | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [resultMode, setResultMode] = useState<'create' | 'edit'>('create');
  const [dayMeetings, setDayMeetings] = useState<VocMeeting[] | null>(null);
  const [followUpSeed, setFollowUpSeed] = useState<Partial<VocMeeting> | null>(null);
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  const base = useMemo(() => filterMeetings(meetings, filter), [meetings, filter]);

  const calendarMonthKey = format(calendarMonth, 'yyyy-MM');
  const calendarMonthLabel = format(calendarMonth, 'M월', { locale: ko });
  const calendarMonthMeetings = useMemo(
    () => base.filter((m) => m.meeting_date?.slice(0, 7) === calendarMonthKey),
    [base, calendarMonthKey],
  );
  const summary = useMemo(() => aggSummary(calendarMonthMeetings), [calendarMonthMeetings]);

  const seriesMap = useMemo(() => buildSeriesMap(meetings), [meetings]);

  const pendingCount = useMemo(
    () => base.filter((m) => m.status === 'Follow-up').length,
    [base],
  );

  const upcomingRows = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    return base
      .filter((m) => isUpcoming(m.status) && m.meeting_date.slice(0, 10) >= today)
      .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date))
      .slice(0, 10)
      .map((m) => ({
        ...m,
        daysUntil: Math.round(
          (new Date(m.meeting_date.slice(0, 10)).getTime() - new Date(today).getTime()) /
            (1000 * 60 * 60 * 24),
        ),
      }));
  }, [base]);

  async function startFollowUp(src: VocMeeting) {
    const sid = src.series_id ?? crypto.randomUUID();
    if (!src.series_id) {
      await updateMeeting(src.id, { series_id: sid });
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
    }
    setFollowUpSeed({
      series_id: sid,
      customer_code:      src.customer_code,
      customer_line_code: src.customer_line_code,
      business_type_code: src.business_type_code,
      customer_contact:   src.customer_contact,
      title:              src.title,
      meeting_type:       '후속 미팅',
    });
    setDetailM(null);
    setShowFollowUp(true);
  }

  async function deleteMeeting(m: VocMeeting) {
    if (!confirm(`"${m.title}" 미팅을 삭제할까요?`)) return;
    const { deleteMeeting: del } = await import('../../api');
    await del(m.id);
    qc.invalidateQueries({ queryKey: MEETINGS_KEY });
    setDetailM(null);
  }

  async function reopenMeeting(m: VocMeeting) {
    await updateMeeting(m.id, { status: '예정' });
    qc.invalidateQueries({ queryKey: MEETINGS_KEY });
    setDetailM(null);
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        로딩 중...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* 헤더 */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold text-foreground">VOC Overview</h1>
          <p className="text-sm text-muted-foreground mt-0.5">고객 미팅 현황 — {format(calendarMonth, 'yyyy년 M월', { locale: ko })}</p>
        </div>
        <Link
          href="/workspace/myvoc/meetings"
          className="text-sm text-primary hover:underline"
        >
          전체 미팅 보기 →
        </Link>
      </header>

      {/* 필터 */}
      <VocFilterBar />

      {/* 통계 카드 */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label={`${calendarMonthLabel} 전체`}  value={summary.total}                      />
        <StatCard label={`${calendarMonthLabel} 예정`}  value={summary.scheduled}  colorClass="text-blue-600" />
        <StatCard label={`${calendarMonthLabel} 완료`}  value={summary.completed}  colorClass="text-green-600" />
        <StatCard label={`${calendarMonthLabel} 완료율`} value={`${summary.completion_rate}%`} colorClass="text-primary" />
        <StatCard label="미결 (후속 대응)" value={pendingCount} sub="전체 기간" />
      </div>

      {/* 캘린더 */}
      <VocCalendar
        meetings={base}
        seriesMap={seriesMap}
        current={calendarMonth}
        onMonthChange={setCalendarMonth}
        holidayCountry={countryCode ?? 'KR'}
        onSelectDay={setDayMeetings}
        onSelectMeeting={setDetailM}
      />

      {/* 다가오는 미팅 */}
      <div className="rounded-xl border border-outline-variant/30 bg-card shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-outline-variant/20">
          <h3 className="text-sm font-semibold text-foreground">다가오는 미팅</h3>
        </div>
        {upcomingRows.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">다가오는 미팅이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>날짜</TableHead>
                  <TableHead>고객사</TableHead>
                  <TableHead>제목</TableHead>
                  <TableHead>미팅 종류</TableHead>
                  <TableHead>상태</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcomingRows.map((m) => {
                  const si = seriesMap.get(m.id);
                  const hasAttach = !!m.attachments?.length;
                  const expanded = expandedIds.has(m.id);
                  const toggle = (e: React.MouseEvent) => {
                    e.stopPropagation();
                    setExpandedIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(m.id)) next.delete(m.id); else next.add(m.id);
                      return next;
                    });
                  };
                  return (
                    <Fragment key={m.id}>
                      <TableRow
                        className="cursor-pointer hover:bg-surface-container-low"
                        onClick={() => setDetailM(m)}
                      >
                        <TableCell className="text-muted-foreground whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {m.meeting_date}
                            {m.daysUntil === 0 && (
                              <span className="rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-xs font-semibold">
                                D-Day
                              </span>
                            )}
                            {m.daysUntil >= 1 && m.daysUntil <= 3 && (
                              <span className="rounded-full bg-amber-100 text-amber-700 px-1.5 py-0.5 text-xs font-semibold">
                                D-{m.daysUntil}
                              </span>
                            )}
                            {m.daysUntil >= 4 && (
                              <span className="text-xs text-muted-foreground/70">
                                D-{m.daysUntil}
                              </span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell className="font-medium">
                          {m.customer_name ?? m.customer_code ?? '-'}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5">
                            {si && (
                              <span className="rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-xs font-medium">
                                {si.seq}차
                              </span>
                            )}
                            {m.title}
                          </span>
                          {hasAttach && (
                            <button
                              className="ml-1.5 text-xs text-muted-foreground hover:text-primary"
                              onClick={toggle}
                            >
                              <Paperclip className="inline h-3.5 w-3.5 mr-0.5" />
                              {m.attachments!.length}
                              {expanded ? <ChevronUp className="inline h-3 w-3" /> : <ChevronDown className="inline h-3 w-3" />}
                            </button>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{m.meeting_type ?? '-'}</TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                              STATUS_CLASS[m.status] ?? 'bg-muted text-muted-foreground',
                            )}
                          >
                            {STATUS_LABEL[m.status] ?? m.status}
                          </span>
                        </TableCell>
                      </TableRow>
                      {expanded && hasAttach && (
                        <TableRow key={`${m.id}-attach`} className="bg-surface-container-low/50">
                          <TableCell colSpan={5} className="py-2 px-6">
                            <div className="space-y-1">
                              {m.attachments!.map((a) => (
                                <a
                                  key={a.id}
                                  href={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/voc-attachments/${a.file_path}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                                >
                                  <Paperclip className="h-3 w-3" />
                                  {a.file_name}
                                </a>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* 다중 미팅 날짜 선택 다이얼로그 */}
      <Dialog open={!!dayMeetings} onOpenChange={(v) => { if (!v) setDayMeetings(null); }}>
        <DialogContent className="max-w-sm" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>미팅 목록</DialogTitle>
          </DialogHeader>
          <ul className="space-y-2">
            {(dayMeetings ?? []).map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => { setDayMeetings(null); setDetailM(m); }}
                  className="w-full rounded-lg border border-outline-variant/30 px-3 py-3 text-left hover:bg-surface-container-low transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium truncate">{m.title}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                        STATUS_CLASS[m.status] ?? 'bg-muted text-muted-foreground',
                      )}
                    >
                      {STATUS_LABEL[m.status] ?? m.status}
                    </span>
                  </div>
                  {(m.customer_name ?? m.meeting_type) && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {[m.customer_name ?? m.customer_code, m.meeting_type].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {/* 디테일 */}
      <MeetingDetailDialog
        open={!!detailM}
        onClose={() => setDetailM(null)}
        meeting={detailM}
        onEdit={() => { setEditM(detailM); setDetailM(null); setShowEdit(true); }}
        onResult={() => {
          const mode = detailM && (detailM.result || detailM.action_items) ? 'edit' : 'create';
          setResultMode(mode);
          setResultM(detailM);
          setDetailM(null);
        }}
        onDelete={() => detailM && deleteMeeting(detailM)}
        onReopen={() => detailM && reopenMeeting(detailM)}
        onFollowUp={() => detailM && startFollowUp(detailM)}
        seriesMeetings={
          detailM?.series_id
            ? meetings
                .filter((m) => m.series_id === detailM.series_id)
                .sort((a, b) => a.meeting_date.localeCompare(b.meeting_date))
            : []
        }
        onSelectMeeting={setDetailM}
      />

      {/* 수정 */}
      <MeetingFormDialog
        open={showEdit}
        onClose={() => setShowEdit(false)}
        meeting={editM}
      />

      {/* 결과 입력 */}
      <MeetingResultDialog
        open={!!resultM}
        onClose={() => setResultM(null)}
        meeting={resultM}
        mode={resultMode}
      />

      {/* 후속 미팅 */}
      <MeetingFormDialog
        open={showFollowUp}
        onClose={() => { setShowFollowUp(false); setFollowUpSeed(null); }}
        seed={followUpSeed as any}
      />
    </div>
  );
}
