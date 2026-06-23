'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  createHolidayOverride,
  deleteHolidayOverride,
  updateHolidayOverride,
} from '../api';
import {
  holidayOverrideSchema,
  overrideFormToInput,
  type HolidayOverrideFormValues,
} from '../lib/schema';
import type {
  Holiday,
  HolidayOverride,
  HolidayOverrideAction,
  HolidayType,
} from '../lib/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  countryCode: string;
  year: number;
  // Google 임포트 항목 클릭 → modify/remove 기본값으로 시작
  baseline?: Holiday | null;
  // 기존 오버라이드 수정
  initial?: HolidayOverride | null;
}

const TYPE_OPTIONS: { value: HolidayType; label: string }[] = [
  { value: 'public', label: 'Public (법정공휴일)' },
  { value: 'bank', label: 'Bank (은행 휴일)' },
  { value: 'school', label: 'School (학교 휴일)' },
  { value: 'observance', label: 'Observance (기념일)' },
  { value: 'optional', label: 'Optional (선택적 휴일)' },
];

const ACTION_OPTIONS: { value: HolidayOverrideAction; label: string; help: string }[] = [
  { value: 'add', label: 'Add (추가)', help: 'Google 임포트에 없는 임시공휴일 등을 추가' },
  { value: 'remove', label: 'Remove (제외)', help: 'Google 은 휴일로 보지만 실제론 아닌 경우' },
  { value: 'modify', label: 'Modify (수정)', help: 'Google 임포트 항목의 이름/타입만 수정' },
];

export function HolidayOverrideDialog({
  open,
  onOpenChange,
  countryCode,
  year,
  baseline,
  initial,
}: Props) {
  const isEdit = !!initial;
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<HolidayOverrideFormValues>({
    resolver: zodResolver(holidayOverrideSchema),
    defaultValues: {
      country_code: countryCode,
      region_code: '',
      date: `${year}-01-01`,
      name: '',
      type: 'public',
      action: 'add',
      reason: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.reset({
        country_code: initial.country_code,
        region_code: initial.region_code ?? '',
        date: initial.date,
        name: initial.name,
        type: initial.type,
        action: initial.action,
        reason: initial.reason ?? '',
      });
    } else if (baseline) {
      form.reset({
        country_code: countryCode,
        region_code: baseline.region_code ?? '',
        date: baseline.date,
        name: baseline.name,
        type: baseline.type,
        action: 'modify',
        reason: '',
      });
    } else {
      form.reset({
        country_code: countryCode,
        region_code: '',
        date: `${year}-01-01`,
        name: '',
        type: 'public',
        action: 'add',
        reason: '',
      });
    }
  }, [open, initial, baseline, countryCode, year, form]);

  const saveMutation = useMutation({
    mutationFn: async (values: HolidayOverrideFormValues) => {
      const input = overrideFormToInput(values);
      if (isEdit && initial) {
        return updateHolidayOverride(initial.id, input);
      }
      return createHolidayOverride(input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['holiday-calendar', countryCode, year] });
      toast({ title: isEdit ? '오버라이드 수정 완료' : '오버라이드 등록 완료' });
      onOpenChange(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '저장 실패';
      toast({ title: '오류', description: msg, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteHolidayOverride(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['holiday-calendar', countryCode, year] });
      toast({ title: '삭제 완료' });
      onOpenChange(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '삭제 실패';
      toast({ title: '오류', description: msg, variant: 'destructive' });
    },
  });

  const onSubmit = form.handleSubmit((v) => saveMutation.mutate(v));

  const watchedAction = form.watch('action');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? '오버라이드 수정' : '오버라이드 추가'}</DialogTitle>
          <DialogDescription>
            Google 임포트 결과를 보정합니다. 동일 (국가/지역/날짜) 조합당 1개만 가능.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>날짜 *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="region_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>지역 코드</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ''}
                        placeholder="예: CA (옵션)"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="action"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>동작 *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ACTION_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {ACTION_OPTIONS.find((o) => o.value === watchedAction)?.help}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>휴일명 *</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="예: 임시공휴일 (선거일)" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>유형</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {TYPE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>사유</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={field.value ?? ''}
                      placeholder="옵션 — 변경 이유, 출처 등"
                      rows={2}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="flex-row gap-2 sm:justify-between">
              {isEdit && initial ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    if (confirm('이 오버라이드를 삭제하시겠습니까?')) {
                      deleteMutation.mutate(initial.id);
                    }
                  }}
                  disabled={saveMutation.isPending || deleteMutation.isPending}
                >
                  삭제
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={saveMutation.isPending}
                >
                  취소
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? '저장 중...' : isEdit ? '수정' : '등록'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
