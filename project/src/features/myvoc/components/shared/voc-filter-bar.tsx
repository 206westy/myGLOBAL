'use client';

import { useMemo } from 'react';
import { X } from 'lucide-react';
import { MultiSelect } from '@/components/ui/multi-select';
import { useVocFilterStore, type FilterArrayKey } from '../../hooks/use-voc-filter-store';
import { useBusinessTypes, useCustomers, useCustomerLines } from '../../hooks/use-lookups';
import { MEETING_TYPES } from '../../constants/meeting-options';
import type { VocMeeting } from '../../lib/types';

interface Props {
  meetings: VocMeeting[];
}

interface FilterField {
  key: FilterArrayKey;
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  options: { value: string; label: string }[];
  selected: string[];
}

export function VocFilterBar({ meetings: _ }: Props) {
  const {
    businessTypes, meetingTypes, customerCodes, customerLineCodes,
    setFilter, clearAll,
  } = useVocFilterStore();

  const hasAny =
    businessTypes.length > 0 || meetingTypes.length > 0 ||
    customerCodes.length > 0 || customerLineCodes.length > 0;

  const { data: btData = [] } = useBusinessTypes();
  const { data: customerData = [] } = useCustomers();
  const { data: lineData = [] } = useCustomerLines();

  const btOptions = useMemo(
    () => btData.map((b) => ({ value: b.code, label: b.name }))
           .sort((a, b) => a.label.localeCompare(b.label)),
    [btData],
  );

  const mTypeOptions = useMemo(
    () => MEETING_TYPES.map((t) => ({ value: t, label: t })),
    [],
  );

  const customerOptions = useMemo(
    () => customerData.map((c) => ({ value: c.code, label: c.name }))
           .sort((a, b) => a.label.localeCompare(b.label)),
    [customerData],
  );

  const lineOptions = useMemo(
    () => lineData.map((l) => ({ value: l.code, label: l.name }))
           .sort((a, b) => a.label.localeCompare(b.label)),
    [lineData],
  );

  const fields: FilterField[] = [
    {
      key: 'businessTypes',
      label: 'Business Type',
      placeholder: '전체',
      searchPlaceholder: 'BT 검색...',
      options: btOptions,
      selected: businessTypes,
    },
    {
      key: 'meetingTypes',
      label: '미팅 종류',
      placeholder: '전체',
      searchPlaceholder: '종류 검색...',
      options: mTypeOptions,
      selected: meetingTypes,
    },
    {
      key: 'customerCodes',
      label: '고객사',
      placeholder: '전체',
      searchPlaceholder: '고객사 검색...',
      options: customerOptions,
      selected: customerCodes,
    },
    {
      key: 'customerLineCodes',
      label: 'Customer Line',
      placeholder: '전체',
      searchPlaceholder: '라인 검색...',
      options: lineOptions,
      selected: customerLineCodes,
    },
  ];

  return (
    <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low/40 px-4 py-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">필터</span>
        {hasAny && (
          <button
            onClick={clearAll}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3 w-3" />
            초기화
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {fields.map((f) => (
          <div key={f.key} className="flex flex-col gap-1 min-w-0">
            <span className="text-xs font-medium text-muted-foreground">{f.label}</span>
            <MultiSelect
              options={f.options}
              value={f.selected}
              onChange={(next) => setFilter(f.key, next)}
              placeholder={f.placeholder}
              searchPlaceholder={f.searchPlaceholder}
              disabled={f.options.length === 0}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
