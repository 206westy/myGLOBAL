'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  personnelFormSchema,
  formToInput,
  type PersonnelFormValues,
} from './schema';
import {
  createPersonnel,
  updatePersonnel,
  fetchBranchCountryCodes,
  fetchBranchOffices,
} from './api';
import type { Personnel, PersonnelInput } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Personnel | null;
}

const EMPTY: PersonnelFormValues = {
  worker_id: '',
  name: '',
  engineer_level: '',
  company_code: '',
  company: '',
  hire_date: '',
  quit_date: '',
  country_code: '',
  subsidiary: '',
  branch: '',
  job: '',
  first_multi_model: '',
  first_multi_level_start: '',
  second_multi_model: '',
  second_multi_level_start: '',
  third_multi_model: '',
  third_multi_level_start: '',
  fourth_multi_model: '',
  fourth_multi_level_start: '',
};

function toForm(p: Personnel): PersonnelFormValues {
  return {
    worker_id: p.worker_id ?? '',
    name: p.name ?? '',
    engineer_level: p.engineer_level != null ? String(p.engineer_level) : '',
    company_code: p.company_code ?? '',
    company: p.company ?? '',
    hire_date: p.hire_date ?? '',
    quit_date: p.quit_date ?? '',
    country_code: p.country_code ?? '',
    subsidiary: p.subsidiary ?? '',
    branch: p.branch ?? '',
    job: p.job ?? '',
    first_multi_model: p.first_multi_model ?? '',
    first_multi_level_start: p.first_multi_level_start ?? '',
    second_multi_model: p.second_multi_model ?? '',
    second_multi_level_start: p.second_multi_level_start ?? '',
    third_multi_model: p.third_multi_model ?? '',
    third_multi_level_start: p.third_multi_level_start ?? '',
    fourth_multi_model: p.fourth_multi_model ?? '',
    fourth_multi_level_start: p.fourth_multi_level_start ?? '',
  };
}

export function PersonnelFormDialog({ open, onOpenChange, initial }: Props) {
  const isEdit = !!initial;
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: EMPTY,
  });

  const { data: countryCodes = [] } = useQuery({
    queryKey: ['branch-country-codes'],
    queryFn: fetchBranchCountryCodes,
    staleTime: 5 * 60_000,
  });

  const { data: branchOffices = [] } = useQuery({
    queryKey: ['branch-offices'],
    queryFn: fetchBranchOffices,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (open) form.reset(initial ? toForm(initial) : EMPTY);
  }, [open, initial, form]);

  const mutation = useMutation({
    mutationFn: async (input: PersonnelInput) => {
      if (isEdit && initial) {
        return updatePersonnel(initial.id, input);
      }
      return createPersonnel(input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['personnel'] });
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
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? '인원 수정' : '인원 추가'}</DialogTitle>
          <DialogDescription>
            인사 마스터 데이터를 입력합니다. 사번/이름은 필수입니다.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-6">
            <Section title="식별">
              <TextField form={form} name="worker_id" label="사번 *" />
              <TextField form={form} name="name" label="이름 *" />
              <FormField
                control={form.control}
                name="engineer_level"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>엔지니어 레벨</FormLabel>
                    <Select
                      value={field.value || '__none__'}
                      onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">선택 안함</SelectItem>
                        <SelectItem value="0">0</SelectItem>
                        <SelectItem value="1">1</SelectItem>
                        <SelectItem value="2">2</SelectItem>
                        <SelectItem value="3">3</SelectItem>
                        <SelectItem value="4">4</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            <Section title="회사 / 조직">
              <TextField form={form} name="company_code" label="회사 코드" />
              <TextField form={form} name="company" label="회사" />
              <FormField
                control={form.control}
                name="country_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>국가 코드</FormLabel>
                    <Select
                      value={field.value || '__none__'}
                      onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">선택 안함</SelectItem>
                        {field.value && !countryCodes.includes(field.value) && (
                          <SelectItem value={field.value}>{field.value} (기존)</SelectItem>
                        )}
                        {countryCodes.map((code) => (
                          <SelectItem key={code} value={code}>
                            {code}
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
                name="subsidiary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>부서</FormLabel>
                    <Select
                      value={field.value || '__none__'}
                      onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">선택 안함</SelectItem>
                        <SelectItem value="PEE1 G">PEE1 G</SelectItem>
                        <SelectItem value="PEE2 G">PEE2 G</SelectItem>
                        <SelectItem value="PEE G">PEE G</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="branch"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>브랜치</FormLabel>
                    <Select
                      value={field.value || '__none__'}
                      onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">선택 안함</SelectItem>
                        {field.value && !branchOffices.includes(field.value) && (
                          <SelectItem value={field.value}>{field.value} (기존)</SelectItem>
                        )}
                        {branchOffices.map((office) => (
                          <SelectItem key={office} value={office}>
                            {office}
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
                name="job"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>직무</FormLabel>
                    <Select
                      value={field.value || '__none__'}
                      onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">선택 안함</SelectItem>
                        <SelectItem value="Customer Service">Customer Service</SelectItem>
                        <SelectItem value="Leader">Leader</SelectItem>
                        <SelectItem value="Office">Office</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            <Section title="재직">
              <DateField form={form} name="hire_date" label="입사일" />
              <DateField form={form} name="quit_date" label="퇴사일" />
            </Section>

            <Section title="멀티모델 1">
              <TextField form={form} name="first_multi_model" label="모델" />
              <DateField form={form} name="first_multi_level_start" label="시작일" />
            </Section>
            <Section title="멀티모델 2">
              <TextField form={form} name="second_multi_model" label="모델" />
              <DateField form={form} name="second_multi_level_start" label="시작일" />
            </Section>
            <Section title="멀티모델 3">
              <TextField form={form} name="third_multi_model" label="모델" />
              <DateField form={form} name="third_multi_level_start" label="시작일" />
            </Section>
            <Section title="멀티모델 4">
              <TextField form={form} name="fourth_multi_model" label="모델" />
              <DateField form={form} name="fourth_multi_level_start" label="시작일" />
            </Section>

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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

type FormShape = ReturnType<typeof useForm<PersonnelFormValues>>;

function TextField({
  form,
  name,
  label,
  type = 'text',
}: {
  form: FormShape;
  name: keyof PersonnelFormValues;
  label: string;
  type?: 'text' | 'number';
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              type={type}
              {...field}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(e.target.value)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function DateField({
  form,
  name,
  label,
}: {
  form: FormShape;
  name: keyof PersonnelFormValues;
  label: string;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              type="date"
              {...field}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(e.target.value)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
