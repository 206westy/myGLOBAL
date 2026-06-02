'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { isCompleted, isUpcoming, STATUS_LABEL, STATUS_CLASS } from '../../lib/status';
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

function LabeledValue({ label, value }: { label: string; value: React.ReactNode }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground mt-0.5">{value}</p>
    </div>
  );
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

  const formattedDate = (() => {
    try {
      return format(new Date(meeting.meeting_date + 'T00:00:00'), 'yyyy년 M월 d일 (EEE)', { locale: ko });
    } catch {
      return meeting.meeting_date;
    }
  })();

  const preAttachments  = (meeting.attachments ?? []).filter((a) => a.stage === 'pre');
  const resultAttachments = (meeting.attachments ?? []).filter((a) => a.stage === 'result');

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug">{meeting.title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* 상태 + 날짜 */}
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={[
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                STATUS_CLASS[meeting.status] ?? 'bg-muted text-muted-foreground',
              ].join(' ')}
            >
              {STATUS_LABEL[meeting.status] ?? meeting.status}
            </span>
            <span className="text-sm text-muted-foreground">{formattedDate}</span>
          </div>

          {/* 시리즈 네비게이션 */}
          {seriesMeetings.length > 1 && (
            <div className="rounded-lg bg-primary/5 border border-primary/20 p-3">
              <p className="text-xs font-medium text-primary mb-2">시리즈 미팅</p>
              <div className="flex flex-wrap gap-1.5">
                {seriesMeetings.map((sm, i) => (
                  <button
                    key={sm.id}
                    onClick={() => onSelectMeeting?.(sm)}
                    className={[
                      'rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
                      sm.id === meeting.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/70',
                    ].join(' ')}
                  >
                    {i === 0 ? '원본' : `${i}차`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 기본 정보 */}
          <div className="grid grid-cols-2 gap-3">
            <LabeledValue
              label="Business Type"
              value={meeting.business_type_name ?? meeting.business_type_code}
            />
            <LabeledValue
              label="고객사"
              value={meeting.customer_name ?? meeting.customer_code}
            />
            <LabeledValue
              label="Customer Line"
              value={meeting.customer_line_name ?? meeting.customer_line_code}
            />
            <LabeledValue
              label="국가"
              value={meeting.country_name ?? meeting.country_code}
            />
            <LabeledValue label="미팅 종류" value={meeting.meeting_type} />
            <LabeledValue label="장소" value={meeting.location} />
            <LabeledValue label="담당자" value={meeting.created_by} />
            <LabeledValue label="고객 담당자" value={meeting.customer_contact} />
          </div>

          {meeting.purpose && (
            <>
              <Separator />
              <LabeledValue label="미팅 목적" value={<span className="whitespace-pre-wrap">{meeting.purpose}</span>} />
            </>
          )}

          {meeting.memo && (
            <LabeledValue label="메모" value={<span className="whitespace-pre-wrap">{meeting.memo}</span>} />
          )}

          {/* 사전 자료 */}
          {preAttachments.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">사전 자료</p>
                <AttachmentList attachments={preAttachments} readonly />
              </div>
            </>
          )}

          {/* 결과 */}
          {isCompleted(meeting.status) && (
            <>
              <Separator />
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">미팅 결과</p>
                {meeting.result && (
                  <LabeledValue label="결과" value={<span className="whitespace-pre-wrap">{meeting.result}</span>} />
                )}
                {meeting.action_items && (
                  <LabeledValue label="액션 아이템" value={<span className="whitespace-pre-wrap">{meeting.action_items}</span>} />
                )}
                {meeting.next_meeting_date && (
                  <LabeledValue label="다음 미팅 일정" value={meeting.next_meeting_date} />
                )}
                {resultAttachments.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">결과 자료</p>
                    <AttachmentList attachments={resultAttachments} readonly />
                  </div>
                )}
              </div>
            </>
          )}

          {/* 액션 버튼 */}
          <Separator />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={onEdit}>수정</Button>
            {isUpcoming(meeting.status) && (
              <Button variant="outline" size="sm" onClick={onResult}>결과 입력</Button>
            )}
            {isCompleted(meeting.status) && (
              <>
                <Button variant="outline" size="sm" onClick={onResult}>결과 수정</Button>
                {onReopen && (
                  <Button variant="outline" size="sm" onClick={onReopen}>예정으로 재오픈</Button>
                )}
              </>
            )}
            <Button variant="outline" size="sm" onClick={onFollowUp}>후속 미팅</Button>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive ml-auto"
              onClick={onDelete}
            >
              삭제
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
