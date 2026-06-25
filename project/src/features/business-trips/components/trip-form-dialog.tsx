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
import { Textarea } from '@/components/ui/textarea';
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
import { fetchBranchOptions } from '@/features/worker/api';
import {
  businessTripFormSchema,
  formToInput,
  type BusinessTripFormValues,
} from '../lib/schema';
import {
  createBusinessTrip,
  fetchModelLookup,
  fetchPersonnelPicker,
  updateBusinessTrip,
  type ModelLookupOption,
} from '../api';
import type { BusinessTrip, PersonnelPickerOption } from '../lib/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** edit mode: 기존 trip 전달 시 update, 없으면 create */
  initial?: BusinessTrip | null;
}

const EMPTY: BusinessTripFormValues = {
  personnel_id: 0,
  name_snapshot: '',
  source_country_code: '',
  source_branch: [],
  target_country_code: '',
  target_branch: [],
  company: '',
  level: '',
  group_code: '',
  model_name: [],
  gsr_no: '',
  remark: '',
  start_date: '',
  end_date: '',
};

function tripToForm(t: BusinessTrip): BusinessTripFormValues {
  return {
    personnel_id: t.personnel_id,
    name_snapshot: t.name_snapshot,
    source_country_code: t.source_country_code ?? '',
    source_branch: t.source_branch ?? [],
    target_country_code: t.target_country_code ?? '',
    target_branch: t.target_branch ?? [],
    company: t.company ?? '',
    level: t.level != null ? String(t.level) : '',
    group_code: t.group_code ?? '',
    model_name: t.model_name ?? [],
    gsr_no: t.gsr_no ?? '',
    remark: t.remark ?? '',
    start_date: t.start_date,
    end_date: t.end_date,
  };
}

export function TripFormDialog({ open, onOpenChange, initial }: Props) {
  const isEdit = !!initial;
  const { toast } = useToast();
  const qc = useQueryClient();

  const form = useForm<BusinessTripFormValues>({
    resolver: zodResolver(businessTripFormSchema),
    defaultValues: EMPTY,
  });

  const { data: personnelOptions = [] } = useQuery({
    queryKey: ['business-trips-personnel-picker'],
    queryFn: fetchPersonnelPicker,
    staleTime: 5 * 60_000,
    enabled: !isEdit, // 편집 모드에선 picker 불필요
  });

  // branches 테이블 — source/target branch select 옵션 소스 (worker 폼 API 재사용)
  const { data: branchOptions = [] } = useQuery({
    queryKey: ['branch-options'],
    queryFn: fetchBranchOptions,
    staleTime: 5 * 60_000,
  });

  // lu_models 룩업 — ModelPicker 옵션 소스
  const { data: modelOptions = [] } = useQuery({
    queryKey: ['business-trips-model-lookup'],
    queryFn: fetchModelLookup,
    staleTime: 5 * 60_000,
  });

  // country code 목록 (branches 에서 distinct)
  const countryCodes = useMemo(() => {
    const set = new Set(branchOptions.map((r) => r.country_code));
    return Array.from(set).sort();
  }, [branchOptions]);

  const watchedSourceCountry = form.watch('source_country_code');
  const sourceBranches = useMemo(() => {
    const matched = watchedSourceCountry
      ? branchOptions.filter((r) => r.country_code === watchedSourceCountry)
      : branchOptions;
    return Array.from(new Set(matched.map((r) => r.office))).sort();
  }, [branchOptions, watchedSourceCountry]);

  const watchedTargetCountry = form.watch('target_country_code');
  const targetBranches = useMemo(() => {
    const matched = watchedTargetCountry
      ? branchOptions.filter((r) => r.country_code === watchedTargetCountry)
      : branchOptions;
    return Array.from(new Set(matched.map((r) => r.office))).sort();
  }, [branchOptions, watchedTargetCountry]);

  useEffect(() => {
    if (open) {
      form.reset(initial ? tripToForm(initial) : EMPTY);
    }
  }, [open, initial, form]);

  const handlePickPersonnel = (p: PersonnelPickerOption) => {
    form.setValue('personnel_id', p.personnel_id, { shouldValidate: true });
    form.setValue('name_snapshot', p.name, { shouldValidate: true });
    // 인원 마스터 값으로 무조건 덮어씀 (선택 후엔 disabled 처리되므로 일관성 보장).
    form.setValue('company', p.company ?? '');
    form.setValue(
      'level',
      p.engineer_level != null ? String(p.engineer_level) : '',
    );
    form.setValue('group_code', p.subsidiary ?? '');
    form.setValue('source_country_code', p.country_code ?? '');
    // personnel 의 branches 전체를 source 로 자동 채움
    form.setValue('source_branch', p.branches);
  };

  // 자동 채움 필드 잠금: 추가 모드에선 personnel 선택 직후, 편집 모드에선 항상.
  // snapshot 값은 trip 시점의 사실이라 임의 수정 금지 — personnel 마스터에서 관리.
  const personnelLocked =
    isEdit || (form.watch('personnel_id') ?? 0) > 0;

  const mutation = useMutation({
    mutationFn: async (values: BusinessTripFormValues) => {
      const input = formToInput(values);
      if (isEdit && initial) {
        return updateBusinessTrip(initial.id, input);
      }
      return createBusinessTrip(input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-trips'] });
      toast({ title: isEdit ? 'Trip updated' : 'Trip added' });
      onOpenChange(false);
    },
    onError: (e: unknown) => {
      toast({
        title: 'Error',
        description: e instanceof Error ? e.message : 'Save failed',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 p-0">
        <DialogHeader className="shrink-0 border-b border-outline-variant/30 px-6 pb-4 pt-6">
          <DialogTitle>{isEdit ? 'Edit Trip' : 'Add Trip'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Edit this trip record. Personnel cannot be changed — delete and re-add to reassign.'
              : 'Select a personnel from the picker to auto-fill company, country and branch. Auto-filled fields are locked — edit the name to unlock.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={onSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <Section title="Personnel">
              <FormField
                control={form.control}
                name="name_snapshot"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      {isEdit ? (
                        <Input
                          {...field}
                          value={field.value ?? ''}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      ) : (
                        <PersonnelAutocomplete
                          value={field.value}
                          onChange={(v) => {
                            field.onChange(v);
                            // 이름 수동 편집 시 personnel_id 무효화
                            form.setValue('personnel_id', 0);
                          }}
                          options={personnelOptions}
                          onPick={handlePickPersonnel}
                        />
                      )}
                    </FormControl>
                    <FormMessage />
                    {form.formState.errors.personnel_id && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.personnel_id.message as string}
                      </p>
                    )}
                  </FormItem>
                )}
              />
            </Section>

            <Section title="Source">
              <CountrySelect
                form={form}
                name="source_country_code"
                label="Mother Country"
                countryCodes={countryCodes}
                disabled={personnelLocked}
              />
              <BranchMultiSelect
                form={form}
                name="source_branch"
                label="Mother Branch"
                branches={sourceBranches}
                disabled={personnelLocked}
              />
            </Section>

            <Section title="Target">
              <CountrySelect
                form={form}
                name="target_country_code"
                label="Target Country"
                countryCodes={countryCodes}
              />
              <BranchMultiSelect
                form={form}
                name="target_branch"
                label="Target Branch"
                branches={targetBranches}
              />
            </Section>

            <Section title="Details">
              <TextField
                form={form}
                name="company"
                label="Company"
                disabled={personnelLocked}
              />
              <FormField
                control={form.control}
                name="level"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Level</FormLabel>
                    <Select
                      value={field.value || '__none__'}
                      onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                      disabled={personnelLocked}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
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
              <TextField
                form={form}
                name="group_code"
                label="Group"
                disabled={personnelLocked}
              />
              <FormField
                control={form.control}
                name="model_name"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Model Name</FormLabel>
                    <FormControl>
                      <ModelPicker
                        value={(field.value as string[]) ?? []}
                        onChange={field.onChange}
                        options={modelOptions}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <TextField form={form} name="gsr_no" label="GSR No" />
            </Section>

            <Section title="Period">
              <DateField form={form} name="start_date" label="Start Date *" />
              <DateField form={form} name="end_date" label="End Date *" />
            </Section>

            <FormField
              control={form.control}
              name="remark"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Remark</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={field.value ?? ''}
                      placeholder="Remarks (optional)"
                      rows={2}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            </div>

            <DialogFooter className="shrink-0 border-t border-outline-variant/30 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving...' : isEdit ? 'Update' : 'Add'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────
// 서브 컴포넌트
// ─────────────────────────────────────────────────────────────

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

type FormShape = ReturnType<typeof useForm<BusinessTripFormValues>>;

function TextField({
  form,
  name,
  label,
  disabled,
}: {
  form: FormShape;
  name: keyof BusinessTripFormValues;
  label: string;
  disabled?: boolean;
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
              {...field}
              value={(field.value as string) ?? ''}
              onChange={(e) => field.onChange(e.target.value)}
              disabled={disabled}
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
  name: keyof BusinessTripFormValues;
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
              value={(field.value as string) ?? ''}
              onChange={(e) => field.onChange(e.target.value)}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function CountrySelect({
  form,
  name,
  label,
  countryCodes,
  disabled,
}: {
  form: FormShape;
  name: keyof BusinessTripFormValues;
  label: string;
  countryCodes: string[];
  disabled?: boolean;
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
              disabled={disabled}
            >
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                {value && !countryCodes.includes(value) && (
                  <SelectItem value={value}>{value} (legacy)</SelectItem>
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
        );
      }}
    />
  );
}

function BranchMultiSelect({
  form,
  name,
  label,
  branches,
  disabled,
}: {
  form: FormShape;
  name: keyof BusinessTripFormValues;
  label: string;
  branches: string[];
  disabled?: boolean;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const selected = (field.value as string[]) ?? [];
        // 옵션: country 로 필터된 branch + 이미 선택된 legacy 값
        const optionSet = new Set<string>(branches);
        for (const v of selected) optionSet.add(v);
        const options = Array.from(optionSet).sort();
        return (
          <FormItem>
            <FormLabel>{label}</FormLabel>
            <FormControl>
              <MultiSelect
                options={options.map((b) => ({ value: b, label: b }))}
                value={selected}
                onChange={field.onChange}
                placeholder="Select branches"
                searchPlaceholder="Search branch..."
                disabled={disabled}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

// 모델 선택기 — business_type_code 1개 선택 → 해당 BT 의 model name 다중 선택.
// 다른 BT 로 전환해서 모델 누적 가능. 이미 선택된 항목은 BT 와 무관하게 chip 으로 노출.
function ModelPicker({
  value,
  onChange,
  options,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: ModelLookupOption[];
}) {
  const [businessType, setBusinessType] = useState<string>('');

  const businessTypes = useMemo(() => {
    const set = new Set<string>();
    for (const o of options) {
      if (o.business_type_code) set.add(o.business_type_code);
    }
    return Array.from(set).sort();
  }, [options]);

  // 선택된 BT 의 model_series 매핑된 series 만 옵션으로 (미매핑 모델은 제외).
  // 현재 폼에 선택된 legacy 값은 dropdown 에서 chip 형태로 보이도록 함께 포함.
  const btModels = useMemo(() => {
    if (!businessType) return [];
    return options.filter((o) => o.business_type_code === businessType);
  }, [options, businessType]);

  const unmappedCount = useMemo(
    () => btModels.filter((m) => !m.series).length,
    [btModels],
  );

  const multiOptions = useMemo(() => {
    const set = new Set<string>();
    for (const m of btModels) {
      if (m.series) set.add(m.series);
    }
    // 이미 선택된 값은 BT 와 무관하게 chip 으로 노출
    for (const v of value) set.add(v);
    return Array.from(set)
      .sort()
      .map((s) => ({ value: s, label: s }));
  }, [btModels, value]);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[140px_1fr] gap-2">
        <Select
          value={businessType || '__none__'}
          onValueChange={(v) => setBusinessType(v === '__none__' ? '' : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Business Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Pick BT</SelectItem>
            {businessTypes.map((bt) => (
              <SelectItem key={bt} value={bt}>
                {bt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <MultiSelect
          options={multiOptions}
          value={value}
          onChange={onChange}
          placeholder={
            businessType ? `Select ${businessType} series` : 'Pick a Business Type first'
          }
          searchPlaceholder="Search series..."
          disabled={!businessType && value.length === 0}
        />
      </div>
      <p className="text-[10px] text-muted-foreground">
        Pick a Business Type → choose series mapped in /admin/model. Switch BT to add series from other types.
      </p>
      {businessType && unmappedCount > 0 && (
        <p className="text-[10px] text-amber-600">
          {unmappedCount} model(s) in {businessType} have no series mapping — set them in /admin/model.
        </p>
      )}
    </div>
  );
}

// personnel 이름 자동완성 — worker 폼의 NameAutocomplete 와 동일한 패턴.
function PersonnelAutocomplete({
  value,
  onChange,
  onPick,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (opt: PersonnelPickerOption) => void;
  options: PersonnelPickerOption[];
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

  const exactMatches = useMemo(
    () => options.filter((o) => o.name === value),
    [options, value],
  );
  const singleExactMatch = exactMatches.length === 1 ? exactMatches[0] : null;
  const hasExactMatch = exactMatches.length > 0;

  // 정확히 1명 일치 → 자동 채움 (동명이인이면 dropdown 유지)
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
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        placeholder="Name or worker ID"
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
              key={m.personnel_id}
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
