'use client';

import { useEffect, useMemo } from 'react';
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
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { createHolidayCountry, updateHolidayCountry } from '../api';
import {
  countryFormToInput,
  holidayCountrySchema,
  type HolidayCountryFormValues,
} from '../lib/schema';
import { listLibraryCountries } from '../lib/library';
import type { HolidayCountry } from '../lib/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: HolidayCountry | null;
  existingCodes: string[];
}

const EMPTY: HolidayCountryFormValues = {
  country_code: '',
  display_name: '',
  enabled: true,
  note: '',
};

export function HolidayCountryFormDialog({
  open,
  onOpenChange,
  initial,
  existingCodes,
}: Props) {
  const isEdit = !!initial;
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<HolidayCountryFormValues>({
    resolver: zodResolver(holidayCountrySchema),
    defaultValues: EMPTY,
  });

  const libCountries = useMemo(() => listLibraryCountries(), []);
  const taken = useMemo(() => new Set(existingCodes), [existingCodes]);

  useEffect(() => {
    if (open) {
      form.reset(
        initial
          ? {
              country_code: initial.country_code,
              display_name: initial.display_name,
              enabled: initial.enabled,
              note: initial.note ?? '',
            }
          : EMPTY,
      );
    }
  }, [open, initial, form]);

  const mutation = useMutation({
    mutationFn: async (values: HolidayCountryFormValues) => {
      const input = countryFormToInput(values);
      if (isEdit && initial) {
        return updateHolidayCountry(initial.country_code, {
          display_name: input.display_name,
          enabled: input.enabled,
          note: input.note,
        });
      }
      return createHolidayCountry(input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['holiday-countries'] });
      toast({ title: isEdit ? '수정 완료' : '등록 완료' });
      onOpenChange(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '저장 실패';
      toast({ title: '오류', description: msg, variant: 'destructive' });
    },
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? '국가 수정' : '국가 추가'}</DialogTitle>
          <DialogDescription>
            라이브러리(date-holidays) 지원 국가 중에서 선택합니다. ISO 3166-1 alpha-2 코드 기준.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <FormField
              control={form.control}
              name="country_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country Code *</FormLabel>
                  <Select
                    value={field.value || ''}
                    onValueChange={(v) => {
                      field.onChange(v);
                      if (!form.getValues('display_name')) {
                        const found = libCountries.find((c) => c.code === v);
                        if (found) form.setValue('display_name', found.name);
                      }
                    }}
                    disabled={isEdit}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="국가 선택" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="max-h-[300px]">
                      {libCountries.map((c) => (
                        <SelectItem
                          key={c.code}
                          value={c.code}
                          disabled={!isEdit && taken.has(c.code)}
                        >
                          {c.code} — {c.name}
                          {!isEdit && taken.has(c.code) ? ' (등록됨)' : ''}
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
              name="display_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>표시명 *</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="!mt-0">활성화</FormLabel>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>비고</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} placeholder="옵션" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={mutation.isPending}
              >
                취소
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? '저장 중...' : isEdit ? '수정' : '등록'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
