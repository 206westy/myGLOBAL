'use client';

import { useEffect, useRef, useState } from 'react';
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
import {
  useEquipmentCountries,
  useEquipmentBusinessTypes,
  useEquipmentCustomers,
  useEquipmentCustomerLines,
} from '../../hooks/use-equipment-cascade';
import { AttachmentField, type AttachmentFieldHandle } from './attachment-field';
import { MEETING_TYPES } from '../../constants/meeting-options';
import type { VocMeeting, VocMeetingCreate, VocMeetingUpdate } from '../../lib/types';

const schema = z.object({
  country_code:       z.string().min(1, '국가를 선택하세요'),
  business_type_code: z.string().min(1, 'Business Type을 선택하세요'),
  customer_code:      z.string().min(1, '고객사를 선택하세요'),
  customer_line_code: z.string().optional().nullable(),
  title:              z.string().min(1, '미팅 제목을 입력하세요'),
  meeting_date:       z.string().min(1, '날짜를 선택하세요'),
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
  const isResettingRef = useRef(false);

  const create = useCreateMeeting();
  const update = useUpdateMeeting();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      country_code: '', business_type_code: '', customer_code: '',
      customer_line_code: '', title: '', meeting_date: '',
      meeting_type: '', purpose: '', location: '',
      created_by: '', customer_contact: '', memo: '',
    },
  });

  const watchCountry = form.watch('country_code');
  const watchBT      = form.watch('business_type_code');
  const watchCust    = form.watch('customer_code');

  // ─── Equipment cascade 훅 ────────────────────────────────────────────
  const { data: countries = [], isLoading: countriesLoading } = useEquipmentCountries();

  const { data: businessTypes = [], isLoading: btLoading } =
    useEquipmentBusinessTypes(watchCountry || null);

  const { data: customers = [], isLoading: custLoading } =
    useEquipmentCustomers(watchCountry || null, watchBT || null);

  const { data: customerLines = [], isLoading: lineLoading } =
    useEquipmentCustomerLines(watchCountry || null, watchBT || null, watchCust || null);

  // 국가 변경 → 하위 초기화 (폼 리셋 중엔 스킵)
  useEffect(() => {
    if (isResettingRef.current) return;
    form.setValue('business_type_code', '');
    form.setValue('customer_code', '');
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchCountry]);

  // BT 변경 → 고객사/라인 초기화 (폼 리셋 중엔 스킵)
  useEffect(() => {
    if (isResettingRef.current) return;
    form.setValue('customer_code', '');
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchBT]);

  // 고객사 변경 → 라인 초기화 (폼 리셋 중엔 스킵)
  useEffect(() => {
    if (isResettingRef.current) return;
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchCust]);

  // 다이얼로그 열릴 때 초기값 세팅
  useEffect(() => {
    if (!open) return;
    setSavedId(null);
    isResettingRef.current = true;
    if (meeting) {
      form.reset({
        country_code:       meeting.country_code ?? '',
        business_type_code: meeting.business_type_code ?? '',
        customer_code:      meeting.customer_code ?? '',
        customer_line_code: meeting.customer_line_code ?? '',
        title:              meeting.title,
        meeting_date:       meeting.meeting_date?.slice(0, 10) ?? '',
        meeting_type:       meeting.meeting_type ?? '',
        purpose:            meeting.purpose ?? '',
        location:           meeting.location ?? '',
        created_by:         meeting.created_by ?? '',
        customer_contact:   meeting.customer_contact ?? '',
        memo:               meeting.memo ?? '',
      });
    } else if (seed) {
      form.reset({
        country_code:       seed.country_code ?? '',
        business_type_code: seed.business_type_code ?? '',
        customer_code:      seed.customer_code ?? '',
        customer_line_code: seed.customer_line_code ?? '',
        title:              seed.title ?? '',
        meeting_date:       seed.meeting_date ?? '',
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
    setTimeout(() => { isResettingRef.current = false; }, 0);
  }, [open, meeting, seed]);

  async function onSubmit(values: FormValues) {
    const toNull = (v: string | null | undefined) => v || null;
    const sanitized = {
      ...values,
      customer_line_code: toNull(values.customer_line_code),
      location:           toNull(values.location),
      created_by:         toNull(values.created_by),
      customer_contact:   toNull(values.customer_contact),
      memo:               toNull(values.memo),
    };

    if (meeting) {
      await update.mutateAsync({ id: meeting.id, input: sanitized as VocMeetingUpdate });
      await attachRef.current?.flush(meeting.id);
      onClose();
    } else {
      const createInput: VocMeetingCreate = {
        ...(sanitized as unknown as VocMeetingCreate),
        ...(seed?.series_id ? { series_id: seed.series_id } : {}),
      };
      const saved = await create.mutateAsync(createInput);
      setSavedId(saved.id);
      await attachRef.current?.flush(saved.id);
      onClose();
    }
  }

  const existingPre = (meeting?.attachments ?? []).filter((a) => a.stage === 'pre');
  const isPending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{meeting ? '미팅 수정' : '미팅 등록'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* 1. 국가 */}
              <FormField
                control={form.control}
                name="country_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>국가 *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ''} disabled={countriesLoading}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={countriesLoading ? '로딩 중...' : '국가 선택'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {countries.map((c) => (
                          <SelectItem key={c.code} value={c.code}>{c.name_ko ?? c.code}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 2. Business Type */}
              <FormField
                control={form.control}
                name="business_type_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Type *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ''}
                      disabled={!watchCountry || btLoading}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={!watchCountry ? '국가를 먼저 선택하세요' : btLoading ? '로딩 중...' : '선택'}
                          />
                        </SelectTrigger>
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

              {/* 3. 고객사 */}
              <FormField
                control={form.control}
                name="customer_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>고객사 *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ''}
                      disabled={!watchBT || custLoading}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={!watchBT ? 'BT를 먼저 선택하세요' : custLoading ? '로딩 중...' : '선택'}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customers.map((c) => (
                          <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 4. Customer Line */}
              <FormField
                control={form.control}
                name="customer_line_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Line</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(v === '__none__' ? null : v)}
                      value={field.value ?? ''}
                      disabled={!watchCust || lineLoading}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={!watchCust ? '고객사를 먼저 선택하세요' : lineLoading ? '로딩 중...' : '선택 (선택 사항)'}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">선택 안함</SelectItem>
                        {customerLines.map((l) => (
                          <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              {/* 미팅 날짜 */}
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

              {/* 미팅 종류 */}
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

            {/* 미팅 목적 */}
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

            <div className="grid grid-cols-2 gap-4">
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
                  <FormItem className="col-span-2">
                    <FormLabel>고객 담당자</FormLabel>
                    <FormControl><Input placeholder="고객사 담당자명" {...field} value={field.value ?? ''} /></FormControl>
                  </FormItem>
                )}
              />
            </div>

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

            {/* 첨부 파일 */}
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
