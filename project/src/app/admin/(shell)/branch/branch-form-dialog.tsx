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
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  branchFormSchema,
  formToInput,
  type BranchFormValues,
} from './schema';
import { createBranch, updateBranch } from './api';
import type { Branch, BranchInput } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Branch | null;
}

const EMPTY: BranchFormValues = {
  customer_line_code: '',
  customer_line_name: '',
  office: '',
  country_code: '',
};

function toForm(b: Branch): BranchFormValues {
  return {
    customer_line_code: b.customer_line_code ?? '',
    customer_line_name: b.customer_line_name ?? '',
    office: b.office ?? '',
    country_code: b.country_code ?? '',
  };
}

export function BranchFormDialog({ open, onOpenChange, initial }: Props) {
  const isEdit = !!initial;
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<BranchFormValues>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (open) form.reset(initial ? toForm(initial) : EMPTY);
  }, [open, initial, form]);

  const mutation = useMutation({
    mutationFn: async (input: BranchInput) => {
      if (isEdit && initial) {
        return updateBranch(initial.id, input);
      }
      return createBranch(input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['branches'] });
      toast({ title: isEdit ? '수정 완료' : '등록 완료' });
      onOpenChange(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : '저장 실패';
      toast({ title: '오류', description: msg, variant: 'destructive' });
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(formToInput(values));
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? '브랜치 수정' : '브랜치 추가'}</DialogTitle>
          <DialogDescription>
            Customer line 매핑 데이터를 입력합니다. Code 와 Name 은 필수입니다.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4">
            <FormField
              control={form.control}
              name="customer_line_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer Line Code *</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      disabled={isEdit}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="customer_line_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer Line Name *</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="office"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Branch</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      placeholder="대시보드 Branch 필터에 사용됨"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="country_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country Code</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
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
