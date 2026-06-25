'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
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
import { MultiSelect } from '@/components/ui/multi-select';
import { useToast } from '@/hooks/use-toast';
import {
  personnelFormSchema,
  formToInput,
  type PersonnelFormValues,
} from '../lib/schema';
import {
  createPersonnel,
  updatePersonnel,
  fetchBranchOptions,
  fetchBusinessTypes,
  fetchLuPersonnel,
  fetchModelSeriesOptions,
  type LuPersonnelOption,
} from '../api';
import type { Personnel, PersonnelInput } from '../lib/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Personnel | null;
}

// 부서 (subsidiary) 선택지 — 신규 표준 코드 + SAP 임포트 기존 코드 + 기타
const SUBSIDIARY_OPTIONS: string[] = [
  ...Array.from({ length: 12 }, (_, i) => `PE${i + 1}`),  // PE1~PE12
  ...Array.from({ length: 4 }, (_, i) => `GB${i + 1}`),   // GB1~GB4
  // SAP 인사 마스터(ZCSR0210) 에서 들어온 기존 부서 코드 — 신규 입력에도 사용 가능
  'PEE G',
  'PEE1 G',
  'PEE2 G',
  'HR G',
  // 주재원 분류
  'Expatriate',
];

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
  divisions: [],
  branches: [],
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
    divisions: p.divisions ?? [],
    branches: p.branches ?? [],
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

  const { data: branchOptions = [] } = useQuery({
    queryKey: ['branch-options'],
    queryFn: fetchBranchOptions,
    staleTime: 5 * 60_000,
  });

  const { data: businessTypes = [] } = useQuery({
    queryKey: ['lu_business_types'],
    queryFn: fetchBusinessTypes,
    staleTime: 5 * 60_000,
  });

  // lu_personnel — 이름 자동완성용. 편집 모드에선 비활성 (이미 채워진 값 그대로 유지).
  const { data: luPersonnel = [] } = useQuery({
    queryKey: ['lu_personnel'],
    queryFn: fetchLuPersonnel,
    staleTime: 5 * 60_000,
    enabled: !initial,
  });

  // model_series.series distinct — 멀티모델 Select 옵션 소스
  const { data: modelSeriesOptions = [] } = useQuery({
    queryKey: ['model-series-options'],
    queryFn: fetchModelSeriesOptions,
    staleTime: 5 * 60_000,
  });

  // country_code 의 정렬된 고유 목록
  const countryCodes = useMemo(() => {
    const set = new Set(branchOptions.map((r) => r.country_code));
    return Array.from(set).sort();
  }, [branchOptions]);

  // 현재 선택된 국가에 매핑된 office 목록 (관계형 필터링)
  const selectedCountry = form.watch('country_code');
  const branchOffices = useMemo(() => {
    const matched = selectedCountry
      ? branchOptions.filter((r) => r.country_code === selectedCountry)
      : branchOptions;
    const set = new Set(matched.map((r) => r.office));
    return Array.from(set).sort();
  }, [branchOptions, selectedCountry]);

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
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>이름 *</FormLabel>
                    <FormControl>
                      <NameAutocomplete
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        options={luPersonnel}
                        onPick={(opt) => {
                          form.setValue('name', opt.name, { shouldValidate: true });
                          form.setValue('worker_id', opt.worker_id, {
                            shouldValidate: true,
                          });
                          form.setValue('company', opt.company ?? '');
                          form.setValue('company_code', opt.company_code ?? '');
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                        {field.value && !SUBSIDIARY_OPTIONS.includes(field.value) && (
                          <SelectItem value={field.value}>
                            {field.value} (기존)
                          </SelectItem>
                        )}
                        {SUBSIDIARY_OPTIONS.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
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
                name="divisions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Division</FormLabel>
                    <FormControl>
                      <MultiSelect
                        options={businessTypes.map((b) => ({
                          value: b.code,
                          label: b.name ? `${b.code} — ${b.name}` : b.code,
                        }))}
                        value={field.value ?? []}
                        onChange={field.onChange}
                        placeholder="Division 선택 (복수 가능)"
                        searchPlaceholder="코드/이름 검색..."
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="branches"
                render={({ field }) => {
                  const selected = field.value ?? [];
                  // 옵션은 country 로 필터된 office 들 + 이미 선택된 값 중 옵션에 없는 것(legacy)
                  const optionSet = new Set<string>(branchOffices);
                  for (const v of selected) optionSet.add(v);
                  const options = Array.from(optionSet).sort();
                  return (
                    <FormItem>
                      <FormLabel>브랜치</FormLabel>
                      <FormControl>
                        <MultiSelect
                          options={options.map((office) => ({
                            value: office,
                            label: office,
                          }))}
                          value={selected}
                          onChange={field.onChange}
                          placeholder="브랜치 선택 (복수 가능)"
                          searchPlaceholder="브랜치 검색..."
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  );
                }}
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
                        <SelectItem value="Field">Field</SelectItem>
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
              <SeriesSelect
                form={form}
                name="first_multi_model"
                label="Series"
                options={modelSeriesOptions}
              />
              <DateField form={form} name="first_multi_level_start" label="시작일" />
            </Section>
            <Section title="멀티모델 2">
              <SeriesSelect
                form={form}
                name="second_multi_model"
                label="Series"
                options={modelSeriesOptions}
              />
              <DateField form={form} name="second_multi_level_start" label="시작일" />
            </Section>
            <Section title="멀티모델 3">
              <SeriesSelect
                form={form}
                name="third_multi_model"
                label="Series"
                options={modelSeriesOptions}
              />
              <DateField form={form} name="third_multi_level_start" label="시작일" />
            </Section>
            <Section title="멀티모델 4">
              <SeriesSelect
                form={form}
                name="fourth_multi_model"
                label="Series"
                options={modelSeriesOptions}
              />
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

// 멀티모델 Series Select — model_series.series distinct 옵션 + legacy 값 자동 노출.
function SeriesSelect({
  form,
  name,
  label,
  options,
}: {
  form: FormShape;
  name: keyof PersonnelFormValues;
  label: string;
  options: string[];
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const value = (field.value as string) || '';
        return (
          <FormItem>
            <FormLabel>{label}</FormLabel>
            <Select
              value={value || '__none__'}
              onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
            >
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="선택" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="__none__">선택 안함</SelectItem>
                {value && !options.includes(value) && (
                  <SelectItem value={value}>{value} (기존)</SelectItem>
                )}
                {options.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        );
      }}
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

// 이름 자동완성 — lu_personnel 에서 매칭되는 이름/사번을 입력 아래 드롭다운으로 표시.
// 선택 시 onPick 호출 → 부모가 worker_id / company / company_code 자동 채움.
// 매칭 안 되면 그냥 타이핑 한 값이 그대로 저장됨 (free text).
// 동명이인 없이 정확히 1명 일치하면 자동 onPick (full name 직접 타이핑 시나리오 지원).
function NameAutocomplete({
  value,
  onChange,
  onPick,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (opt: LuPersonnelOption) => void;
  options: LuPersonnelOption[];
}) {
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    if (!value || value.length < 1 || options.length === 0) return [];
    const q = value.toLowerCase();
    return options
      .filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          o.worker_id.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [value, options]);

  // 정확히 같은 이름인 옵션들 — 동명이인 대응
  const exactMatches = useMemo(
    () => options.filter((o) => o.name === value),
    [options, value],
  );
  const singleExactMatch = exactMatches.length === 1 ? exactMatches[0] : null;
  const hasExactMatch = exactMatches.length > 0;

  // 정확히 1명 일치 → 자동 채움 (동명이인이면 사용자가 직접 선택하도록 dropdown 유지)
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);
  const lastAutoPickedRef = useRef<string | null>(null);
  useEffect(() => {
    if (singleExactMatch && value !== lastAutoPickedRef.current) {
      onPickRef.current(singleExactMatch);
      lastAutoPickedRef.current = value;
    } else if (!hasExactMatch) {
      lastAutoPickedRef.current = null;
    }
  }, [singleExactMatch, hasExactMatch, value]);

  // 동명이인 (2명 이상 정확 일치) → dropdown 유지, 단일 정확 일치 → dropdown 숨김 (이미 자동 채움됨)
  const showDropdown =
    focused &&
    matches.length > 0 &&
    !singleExactMatch &&
    options.length > 0;

  return (
    <div className="relative">
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        // blur 직후 click 이벤트가 발화하도록 잠시 지연
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        autoComplete="off"
      />
      {hasExactMatch && (
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-emerald-600">
          <Check className="h-4 w-4" />
        </span>
      )}
      {showDropdown && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover shadow-md">
          {matches.map((m) => (
            <button
              key={m.worker_id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(m);
                setFocused(false);
              }}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
            >
              <span className="font-medium">{m.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {m.worker_id}
                {m.company ? ` · ${m.company}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
