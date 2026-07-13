'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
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
import { Button } from '@/components/ui/button';
import { KoreanInput, KoreanTextarea } from '@/components/ui/korean-input';
import { Input } from '@/components/ui/input';
import { useForm, type FieldErrors } from 'react-hook-form';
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

// ─── 스키마 ───────────────────────────────────────────────────────────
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

// ─── 필수 항목 누락 다이얼로그 ───────────────────────────────────────
function MissingFieldsDialog({
  fields,
  onClose,
}: {
  fields: string[];
  onClose: () => void;
}) {
  return (
    <Dialog open={fields.length > 0} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            필수 항목을 입력해주세요
          </DialogTitle>
        </DialogHeader>
        <ul className="space-y-1.5 py-1">
          {fields.map((f) => (
            <li key={f} className="flex items-center gap-2 text-sm text-foreground">
              <span className="w-1.5 h-1.5 rounded-full bg-destructive shrink-0" />
              {f}
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button type="button" onClick={onClose}>확인</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Props ────────────────────────────────────────────────────────────
interface Props {
  open: boolean;
  onClose: () => void;
  meeting?: VocMeeting | null;
  seed?: Partial<VocMeetingCreate> | null;
}

// ─── 컴포넌트 ─────────────────────────────────────────────────────────
export function MeetingFormDialog({ open, onClose, meeting, seed }: Props) {
  const attachRef       = useRef<AttachmentFieldHandle>(null);
  const [savedId, setSavedId]           = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const isResettingRef  = useRef(false);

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

  // ─── Equipment cascade 훅 ────────────────────────────────────────
  const { data: countries = [], isLoading: countriesLoading } = useEquipmentCountries();
  const { data: businessTypes = [], isLoading: btLoading } =
    useEquipmentBusinessTypes(watchCountry || null);
  const { data: customers = [], isLoading: custLoading } =
    useEquipmentCustomers(watchCountry || null, watchBT || null);
  const { data: customerLines = [], isLoading: lineLoading } =
    useEquipmentCustomerLines(watchCountry || null, watchBT || null, watchCust || null);

  // ─── 국가 변경 → 하위 초기화 ────────────────────────────────────
  useEffect(() => {
    if (isResettingRef.current) return;
    form.setValue('business_type_code', '');
    form.setValue('customer_code', '');
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchCountry]);

  useEffect(() => {
    if (isResettingRef.current) return;
    form.setValue('customer_code', '');
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchBT]);

  useEffect(() => {
    if (isResettingRef.current) return;
    form.setValue('customer_line_code', '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchCust]);

  // ─── 다이얼로그 열릴 때 초기값 세팅 ────────────────────────────
  useEffect(() => {
    if (!open) return;
    setSavedId(null);
    setMissingFields([]);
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
        meeting_date:       '',
        meeting_type:       seed.meeting_type ?? '',
        purpose:            '',
        location:           seed.location ?? '',
        created_by:         seed.created_by ?? '',
        customer_contact:   seed.customer_contact ?? '',
        memo:               '',
      });
    } else {
      form.reset();
    }
    setTimeout(() => { isResettingRef.current = false; }, 0);
  }, [open, meeting, seed]);

  // ─── 제출 ────────────────────────────────────────────────────────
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

  // ─── 검증 실패 핸들러 ────────────────────────────────────────────
  function onFormError(errors: FieldErrors<FormValues>) {
    const missing: string[] = [];
    if (errors.country_code)       missing.push('국가');
    if (errors.business_type_code) missing.push('Business Type');
    if (errors.customer_code)      missing.push('고객사');
    if (errors.title)              missing.push('미팅 제목');
    if (errors.meeting_date)       missing.push('미팅 날짜');
    if (errors.meeting_type)       missing.push('미팅 종류');
    if (errors.purpose)            missing.push('미팅 목적');
    setMissingFields(missing);
  }

  const existingPre = (meeting?.attachments ?? []).filter((a) => a.stage === 'pre');
  const isPending   = create.isPending || update.isPending;

  return (
    <>
      {/* 필수 항목 누락 경고 */}
      <MissingFieldsDialog
        fields={missingFields}
        onClose={() => setMissingFields([])}
      />

      <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{meeting ? '미팅 수정' : '미팅 등록'}</DialogTitle>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit, onFormError)} className="space-y-4">

              {/* ── AI 자동 채우기 배너 (API key 설정 시 활성화) ── */}
              <div className="rounded-xl bg-indigo-50 border border-indigo-100 px-4 py-3 flex items-center gap-3 opacity-60 select-none">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-indigo-700">✨ AI 자동 채우기</p>
                  <p className="text-xs text-indigo-500 mt-0.5">
                    사전 자료(이미지·PDF·PPTX)를 첨부하면 미팅 정보가 자동으로 채워집니다.
                    <span className="ml-1 font-medium text-indigo-400">(API key 설정 후 사용 가능)</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  className="shrink-0 px-3 py-1.5 text-sm font-medium rounded-lg bg-indigo-300 text-white cursor-not-allowed"
                >
                  파일 선택
                </button>
              </div>

              {/* ── Business Type / 날짜 ── */}
              <div className="grid grid-cols-2 gap-4">
                {/* 국가 */}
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

                {/* Business Type */}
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

                {/* 고객사 */}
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

                {/* Customer Line */}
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
                    <FormControl>
                      <KoreanInput placeholder="미팅 제목" {...field} value={field.value ?? ''} />
                    </FormControl>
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
                      <KoreanTextarea
                        rows={3}
                        placeholder="미팅 목적을 입력하세요"
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 장소 */}
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>장소</FormLabel>
                    <FormControl>
                      <KoreanInput placeholder="PSK 동탄" {...field} value={field.value ?? ''} />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* 담당자 / 고객 담당자 */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="created_by"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>담당자</FormLabel>
                      <FormControl>
                        <KoreanInput placeholder="PSK 담당자명" {...field} value={field.value ?? ''} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="customer_contact"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>고객 담당자</FormLabel>
                      <FormControl>
                        <KoreanInput
                          placeholder="고객사 담당자명"
                          {...field}
                          value={field.value ?? ''}
                        />
                      </FormControl>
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
                      <KoreanTextarea
                        rows={2}
                        placeholder="기타 메모"
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* 사전 자료 첨부 */}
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
    </>
  );
}
