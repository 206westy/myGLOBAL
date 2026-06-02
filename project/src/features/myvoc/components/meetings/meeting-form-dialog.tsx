'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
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
  FormMessage,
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
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateMeeting, useUpdateMeeting } from '../../hooks/use-meetings';
import { useBusinessTypes, useCustomers, useCustomerLines } from '../../hooks/use-lookups';
import { AttachmentField, type AttachmentFieldHandle } from './attachment-field';
import { MEETING_TYPES } from '../../constants/meeting-options';
import type { VocMeeting, VocMeetingCreate, VocMeetingUpdate } from '../../lib/types';

const schema = z.object({
  title:              z.string().min(1, '미팅 제목을 입력하세요'),
  meeting_date:       z.string().min(1, '날짜를 선택하세요'),
  business_type_code: z.string().min(1, 'Business Type을 선택하세요'),
  customer_code:      z.string().min(1, '고객사를 선택하세요'),
  customer_line_code: z.string().optional().nullable(),
  country_code:       z.string().optional().nullable(),
  meeting_type:       z.string().min(1, '미팅 종류를 선택하세요'),
  purpose:            z.string().min(1, '미팅 목적을 입력하세요'),
  location:           z.string().optional().nullable(),
  created_by:         z.string().optional().nullable(),
  customer_contact:   z.string().optional().nullable(),
  memo:               z.string().optional().nullable(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  meeting?: VocMeeting | null;
  seed?: Partial<VocMeetingCreate> | null;
}

export function MeetingFormDialog({ open, onClose, meeting, seed }: Props) {
  const attachRef = useRef<AttachmentFieldHandle>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const create = useCreateMeeting();
  const update = useUpdateMeeting();

  const { data: businessTypes = [] } = useBusinessTypes();
  const { data: allCustomers = [] } = useCustomers();
  const { data: allLines = [] } = useCustomerLines();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      meeting_date: '',
      business_type_code: '',
      customer_code: '',
      customer_line_code: '',
      country_code: '',
      meeting_type: '',
      purpose: '',
      location: '',
      created_by: '',
      customer_contact: '',
      memo: '',
    },
  });

  const watchBT    = form.watch('business_type_code');
  const watchCust  = form.watch('customer_code');

  // 고객사: 선택된 BT 기준
  const customerOptions = useMemo(() => {
    if (!watchBT) return allCustomers;
    // lu_customer_lines 로 BT-고객사 관계를 역으로 찾음
    const validCustomerCodes = new Set(
      allLines
        .filter((l) =>
          businessTypes.some((bt) => bt.code === watchBT) ? true : false,
        )
        .map((l) => l.customer_code),
    );
    // BT와 연결된 라인이 있는 고객사만 (데이터가 없으면 전체 표시)
    return validCustomerCodes.size > 0
      ? allCustomers.filter((c) => validCustomerCodes.has(c.code))
      : allCustomers;
  }, [watchBT, allCustomers, allLines, businessTypes]);

  const lineOptions = useMemo(
    () => allLines.filter((l) => l.customer_code === watchCust),
    [allLines, watchCust],
  );

  // 고객사 변경 → country_code 자동 채움
  useEffect(() => {
    const cust = allCustomers.find((c) => c.code === watchCust);
    if (cust?.country_code) form.setValue('country_code', cust.country_code);
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchCust]);

  // BT 변경 → 고객사/라인 초기화
  useEffect(() => {
    form.setValue('customer_code', '');
    form.setValue('customer_line_code', '');
    form.setValue('country_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchBT]);

  // 다이얼로그 열릴 때 초기값 세팅
  useEffect(() => {
    if (!open) return;
    setSavedId(null);
    if (meeting) {
      form.reset({
        title:              meeting.title,
        meeting_date:       meeting.meeting_date?.slice(0, 10) ?? '',
        business_type_code: meeting.business_type_code ?? '',
        customer_code:      meeting.customer_code ?? '',
        customer_line_code: meeting.customer_line_code ?? '',
        country_code:       meeting.country_code ?? '',
        meeting_type:       meeting.meeting_type ?? '',
        purpose:            meeting.purpose ?? '',
        location:           meeting.location ?? '',
        created_by:         meeting.created_by ?? '',
        customer_contact:   meeting.customer_contact ?? '',
        memo:               meeting.memo ?? '',
      });
    } else if (seed) {
      form.reset({
        title:              seed.title ?? '',
        meeting_date:       seed.meeting_date ?? '',
        business_type_code: seed.business_type_code ?? '',
        customer_code:      seed.customer_code ?? '',
        customer_line_code: seed.customer_line_code ?? '',
        country_code:       seed.country_code ?? '',
        meeting_type:       seed.meeting_type ?? '',
        purpose:            '',
        location:           '',
        created_by:         '',
        customer_contact:   '',
        memo:               '',
      });
    } else {
      form.reset();
    }
  }, [open, meeting, seed]);

  async function onSubmit(values: FormValues) {
    if (meeting) {
      await update.mutateAsync({ id: meeting.id, input: values as VocMeetingUpdate });
      await attachRef.current?.flush(meeting.id);
      onClose();
    } else {
      const saved = await create.mutateAsync(values as unknown as VocMeetingCreate);
      setSavedId(saved.id);
      await attachRef.current?.flush(saved.id);
      onClose();
    }
  }

  const existingPre = (meeting?.attachments ?? []).filter((a) => a.stage === 'pre');
  const isPending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{meeting ? '미팅 수정' : '미팅 등록'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Business Type */}
              <FormField
                control={form.control}
                name="business_type_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Type *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl>
                        <SelectTrigger><SelectValue placeholder="선택" /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {businessTypes.map((bt) => (
                          <SelectItem key={bt.code} value={bt.code}>{bt.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Date */}
              <FormField
                control={form.control}
                name="meeting_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>미팅 날짜 *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Customer */}
              <FormField
                control={form.control}
                name="customer_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>고객사 *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ''}
                      disabled={!watchBT}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={watchBT ? '선택' : 'BT를 먼저 선택하세요'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customerOptions.map((c) => (
                          <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Customer Line */}
              <FormField
                control={form.control}
                name="customer_line_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Line</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ''}
                      disabled={!watchCust}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={watchCust ? '선택 (선택 사항)' : '고객사를 먼저 선택하세요'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {lineOptions.map((l) => (
                          <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>

            {/* 미팅 제목 */}
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>미팅 제목 *</FormLabel>
                  <FormControl><Input placeholder="미팅 제목" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              {/* Meeting Type */}
              <FormField
                control={form.control}
                name="meeting_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>미팅 종류 *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''}>
                      <FormControl>
                        <SelectTrigger><SelectValue placeholder="선택" /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {MEETING_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Location */}
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>장소</FormLabel>
                    <FormControl><Input placeholder="PSK 동탄" {...field} value={field.value ?? ''} /></FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="created_by"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>담당자</FormLabel>
                    <FormControl><Input placeholder="Kim" {...field} value={field.value ?? ''} /></FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customer_contact"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>고객 담당자</FormLabel>
                    <FormControl><Input placeholder="고객사 담당자명" {...field} value={field.value ?? ''} /></FormControl>
                  </FormItem>
                )}
              />
            </div>

            {/* Purpose */}
            <FormField
              control={form.control}
              name="purpose"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>미팅 목적 *</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="미팅 목적을 입력하세요" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Memo */}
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

            {/* Attachment */}
            <div className="border-t border-outline-variant/30 pt-4">
              <AttachmentField
                ref={attachRef}
                stage="pre"
                meetingId={savedId ?? meeting?.id ?? null}
                existing={existingPre}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>취소</Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? '저장 중...' : '저장'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
