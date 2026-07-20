'use client';

import { useState } from 'react';
import { CalendarRange, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

// 년월(YYYY-MM) 범위 선택 — FilterPill 과 동일한 pill 트리거 + 커스텀 월 그리드.
// (네이티브 month input 은 브라우저 기본 UI 라 디자인 시스템과 어긋나 사용하지 않음)

interface MonthRangePickerProps {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
  className?: string;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parseYear = (m: string | null, fallback: number) =>
  m ? Number(m.slice(0, 4)) : fallback;

function MonthField({
  label,
  value,
  onSelect,
  defaultYear,
}: {
  label: string;
  value: string | null;
  onSelect: (v: string | null) => void;
  defaultYear: number;
}) {
  const [year, setYear] = useState(parseYear(value, defaultYear));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span className="text-[0.7rem] font-medium tabular-nums text-foreground">
          {value ?? 'All'}
        </span>
      </div>
      <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-1 py-0.5">
        <button
          onClick={() => setYear((y) => y - 1)}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
          aria-label="Previous year"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="font-headline text-[0.8rem] font-semibold tabular-nums text-foreground">
          {year}
        </span>
        <button
          onClick={() => setYear((y) => y + 1)}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
          aria-label="Next year"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {MONTH_LABELS.map((m, i) => {
          const monthValue = `${year}-${String(i + 1).padStart(2, '0')}`;
          const isSelected = value === monthValue;
          return (
            <button
              key={m}
              onClick={() => onSelect(isSelected ? null : monthValue)}
              className={cn(
                'rounded-lg px-1.5 py-1.5 text-[0.7rem] font-medium transition-colors',
                isSelected
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : 'text-foreground hover:bg-surface-container-low',
              )}
            >
              {m}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonthRangePicker({ from, to, onChange, className }: MonthRangePickerProps) {
  const hasValue = from !== null || to !== null;
  const summary = !hasValue
    ? 'All'
    : `${from ?? '…'} – ${to ?? '…'}`;
  const currentYear = new Date().getFullYear();

  return (
    <div
      className={cn(
        'rgl-no-drag inline-flex h-8 items-center gap-1 rounded-full border border-outline-variant/40 bg-card pr-1 pl-3 text-[0.75rem]',
        className,
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1.5 outline-none">
          <CalendarRange className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="font-medium text-foreground">Period:</span>
          <span className="tabular-nums text-muted-foreground">{summary}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[380px] p-3">
          <div className="grid grid-cols-2 gap-4">
            <MonthField
              label="From"
              value={from}
              onSelect={(v) => onChange(v, to)}
              defaultYear={parseYear(to, currentYear)}
            />
            <div className="relative">
              <div className="absolute -left-2 top-0 h-full w-px bg-outline-variant/30" />
              <MonthField
                label="To"
                value={to}
                onSelect={(v) => onChange(from, v)}
                defaultYear={parseYear(from, currentYear)}
              />
            </div>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        onClick={() => onChange(null, null)}
        className={cn(
          'flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground',
          !hasValue && 'pointer-events-none opacity-0',
        )}
        aria-label="Clear date range"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
