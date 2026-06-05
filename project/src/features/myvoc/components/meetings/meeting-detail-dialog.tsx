'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { isUpcoming, STATUS_LABEL, STATUS_CLASS } from '../../lib/status';
import { AttachmentList } from './attachment-list';
import type { VocMeeting } from '../../lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  meeting: VocMeeting | null;
  onEdit: () => void;
  onResult: () => void;
  onDelete: () => void;
  onReopen?: () => void;
  onFollowUp: () => void;
  seriesMeetings?: VocMeeting[];
  onSelectMeeting?: (m: VocMeeting) => void;
}

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-3 gap-2 py-2 border-b border-outline-variant/20 last:border-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="col-span-2 text-sm text-foreground whitespace-pre-wrap">{value}</dd>
    </div>
  );
}

function fmtDate(d: string | null | undefined) {
  if (!d) return null;
  try { return format(new Date(d + 'T00:00:00'), 'yyyy년 M월 d일 (EEE)', { locale: ko }); }
  catch { return d; }
}

export function MeetingDetailDialog({
  open,
  onClose,
  meeting,
  onEdit,
  onResult,
  onDelete,
  onReopen,
  onFollowUp,
  seriesMeetings = [],
  onSelectMeeting,
}: Props) {
  if (!meeting) return null;

  const isTerminal  = !isUpcoming(meeting.status);
  const hasResult   = !!(meeting.result || meeting.action_items);
  const isSeries    = seriesMeetings.length >= 2;
  const seriesIdx   = seriesMeetings.findIndex((sm) => sm.id === meeting.id);
  const showSeq     = isSeries && seriesIdx > 0;

  // 결과가 있는 미팅만, 최신 순
  const resultMeetings = (isSeries ? seriesMeetings : [meeting])
    .filter((m) =>
      m.result ||
      m.action_items ||
      (m.attachments ?? []).some((a) => a.stage === 'result'),
    )
    .slice()
    .reverse();

  const preAttachments = (meeting.attachments ?? []).filter((a) => a.stage === 'pre');

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <div className="flex items-start justify-between gap-3 pr-6">
            <div className="min-w-0">
              <DialogTitle className="leading-snug flex items-center gap-2 flex-wrap">
                {showSeq && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold">
                    {seriesIdx}차
                  </span>
                )}
                <span>{meeting.title}</span>
              </DialogTitle>
              {(meeting.customer_name ?? meeting.customer_code) && (
                <p className="text-sm text-muted-foreground mt-0.5">
                  {meeting.customer_name ?? meeting.customer_code}
                </p>
              )}
            </div>
            <span className={[
              'shrink-0 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
              STATUS_CLASS[meeting.status] ?? 'bg-muted text-muted-foreground',
            ].join(' ')}>
              {STATUS_LABEL[meeting.status] ?? meeting.status}
            </span>
          </div>
        </DialogHeader>

        <div className="space-y-4">

          {/* ── 미팅 결과 (결과 있을 때 상단 표시) ── */}
          {resultMeetings.length > 0 && (
            <div className="rounded-lg bg-green-50 border border-green-200/70 p-4 space-y-3">
              <p className="text-sm font-semibold text-green-800">미팅 결과</p>
              {resultMeetings.map((m) => {
                const idx      = seriesMeetings.findIndex((sm) => sm.id === m.id);
                const isCurrent = m.id === meeting.id;
                const rAtts    = (m.attachments ?? []).filter((a) => a.stage === 'result');
                return (
                  <div
                    key={m.id}
                    className={
                      isSeries
                        ? `rounded-lg p-3 space-y-2 bg-white/70${isCurrent ? ' ring-1 ring-green-400' : ''}`
                        : 'space-y-2'
                    }
                  >
                    {isSeries && (
                      <div className="flex items-center gap-2">
                        {idx > 0
                          ? <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold">{idx}차</span>
                          : <span className="text-xs font-medium text-muted-foreground">원본</span>
                        }
                        <span className="text-xs text-muted-foreground">{m.meeting_date}</span>
                        {isCurrent && <span className="text-[11px] text-green-600">· 현재</span>}
                      </div>
                    )}
                    <dl>
                      <Row label="결과"         value={m.result} />
                      <Row label="Action Items" value={m.action_items} />
                      <Row label="다음 미팅"    value={fmtDate(m.next_meeting_date)} />
                    </dl>
                    {rAtts.length > 0 && (
                      <div className="pt-1">
                        <AttachmentList attachments={rAtts} readonly />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── 기본 정보 ── */}
          <dl>
            <Row label="미팅 날짜"      value={fmtDate(meeting.meeting_date)} />
            <Row label="장소"           value={meeting.location} />
            <Row label="Business Type" value={meeting.business_type_name ?? meeting.business_type_code} />
            <Row label="Customer Line" value={meeting.customer_line_name ?? meeting.customer_line_code} />
            <Row label="국가"           value={meeting.country_name ?? meeting.country_code} />
            <Row label="미팅 종류"      value={meeting.meeting_type} />
            <Row label="담당자"         value={meeting.created_by} />
            <Row label="고객 담당자"    value={meeting.customer_contact} />
            <Row label="목적"           value={meeting.purpose} />
            <Row label="메모"           value={meeting.memo} />
          </dl>

          {/* ── 관련 미팅 (시리즈) ── */}
          {isSeries && (
            <div className="border-t border-outline-variant/20 pt-3">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                관련 미팅 ({seriesMeetings.length}차)
              </p>
              <ol className="space-y-1">
                {seriesMeetings.map((sm, i) => {
                  const isCurrent = sm.id === meeting.id;
                  return (
                    <li key={sm.id}>
                      <button
                        disabled={isCurrent}
                        onClick={() => onSelectMeeting?.(sm)}
                        className={[
                          'w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors',
                          isCurrent
                            ? 'bg-primary/5 font-medium cursor-default'
                            : 'hover:bg-surface-container-low',
                        ].join(' ')}
                      >
                        {i > 0 && (
                          <span className="shrink-0 inline-flex items-center rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold">
                            {i}차
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground shrink-0">{sm.meeting_date}</span>
                        <span className="truncate text-foreground">{sm.title}</span>
                        <span className="ml-auto shrink-0">
                          <span className={[
                            'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                            STATUS_CLASS[sm.status] ?? 'bg-muted text-muted-foreground',
                          ].join(' ')}>
                            {STATUS_LABEL[sm.status] ?? sm.status}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* ── 사전 자료 ── */}
          {preAttachments.length > 0 && (
            <div className="border-t border-outline-variant/20 pt-3">
              <p className="text-xs font-medium text-muted-foreground mb-2">사전 자료</p>
              <AttachmentList attachments={preAttachments} readonly />
            </div>
          )}

          {/* ── 액션 버튼 ── */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/20">
            <div>
              {isTerminal && (
                <Button size="sm" onClick={onFollowUp}>후속 미팅 등록</Button>
              )}
            </div>
            <div className="flex gap-2">
              {isTerminal ? (
                <>
                  <Button variant="outline" size="sm" onClick={onResult}>결과 수정</Button>
                  {onReopen && (
                    <Button variant="outline" size="sm" onClick={onReopen}>재오픈</Button>
                  )}
                </>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={onEdit}>수정</Button>
                  <Button size="sm" onClick={onResult}>
                    {hasResult ? '결과 수정' : '완료 처리'}
                  </Button>
                </>
              )}
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive border-destructive/30 hover:border-destructive/60"
                onClick={onDelete}
              >
                삭제
              </Button>
            </div>
          </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}
