'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useForm } from 'react-hook-form';
import { useEffect, useRef, useMemo } from 'react';
import { useCompleteMeeting, MEETINGS_KEY } from '../../hooks/use-meetings';
import { useQueryClient } from '@tanstack/react-query';
import { AttachmentField, type AttachmentFieldHandle } from './attachment-field';
import { RESULT_STATUSES } from '../../constants/meeting-options';
import { STATUS_LABEL } from '../../lib/status';
import type { VocMeeting, MeetingStatus } from '../../lib/types';

interface FormValues {
  result: string;
  action_items: string;
  next_meeting_date: string;
  memo: string;
  status: MeetingStatus;
}

interface Props {
  open: boolean;
  onClose: () => void;
  meeting: VocMeeting | null;
  mode?: 'create' | 'edit';
}

export function MeetingResultDialog({ open, onClose, meeting, mode = 'create' }: Props) {
  const attachRef = useRef<AttachmentFieldHandle>(null);
  const complete = useCompleteMeeting();
  const qc = useQueryClient();

  const form = useForm<FormValues>({
    defaultValues: {
      result: '',
      action_items: '',
      next_meeting_date: '',
      memo: '',
      status: '완료',
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      result:            meeting?.result ?? '',
      action_items:      meeting?.action_items ?? '',
      next_meeting_date: meeting?.next_meeting_date?.slice(0, 10) ?? '',
      memo:              meeting?.memo ?? '',
      status:            (meeting?.status && RESULT_STATUSES.includes(meeting.status as MeetingStatus))
                           ? (meeting.status as MeetingStatus)
                           : '완료',
    });
  }, [open, meeting]);

  async function onSubmit(values: FormValues) {
    if (!meeting) return;
    await complete.mutateAsync({
      id: meeting.id,
      result: {
        ...values,
        next_meeting_date: values.next_meeting_date || null,
      },
    });
    await attachRef.current?.flush(meeting.id);
    // flush 후 재조회 — complete 직후 리패치가 첨부파일 저장보다 먼저 끝날 수 있어 재무효화
    await qc.invalidateQueries({ queryKey: MEETINGS_KEY });
    onClose();
  }

  const watchedStatus = form.watch('status');
  const showNextDate = watchedStatus === 'Follow-up';

  // 다음 미팅 일정 필드가 사라질 때 값 초기화
  useEffect(() => {
    if (!showNextDate) form.setValue('next_meeting_date', '');
  }, [showNextDate]);

  const existingResult = useMemo(
    () => (meeting?.attachments ?? []).filter((a) => a.stage === 'result'),
    [meeting],
  );

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {mode === 'create' ? '결과 입력' : '결과 수정'} — {meeting?.title}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* 상태 */}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>결과 상태</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {RESULT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{STATUS_LABEL[s] ?? s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />

            {/* 결과 */}
            <FormField
              control={form.control}
              name="result"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>미팅 결과</FormLabel>
                  <FormControl>
                    <Textarea rows={4} placeholder="미팅 결과를 입력하세요" {...field} value={field.value ?? ''} />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* 액션 아이템 */}
            <FormField
              control={form.control}
              name="action_items"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>액션 아이템</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="후속 조치 사항" {...field} value={field.value ?? ''} />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* 다음 미팅 일정 — Completed / Follow-up / 완료 상태일 때만 표시 */}
            {showNextDate && (
              <FormField
                control={form.control}
                name="next_meeting_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>다음 미팅 일정</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value ?? ''} />
                    </FormControl>
                  </FormItem>
                )}
              />
            )}

            {/* 메모 */}
            <FormField
              control={form.control}
              name="memo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>메모</FormLabel>
                  <FormControl>
                    <Textarea rows={2} placeholder="기타 메모" {...field} value={field.value ?? ''} />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* 결과 자료 첨부 */}
            <div className="border-t border-outline-variant/30 pt-4">
              <AttachmentField
                ref={attachRef}
                stage="result"
                meetingId={meeting?.id ?? null}
                existing={existingResult}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>취소</Button>
              <Button type="submit" disabled={complete.isPending}>
                {complete.isPending ? '저장 중...' : '저장'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
