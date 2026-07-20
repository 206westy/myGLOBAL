'use client';

import { X, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { type FilterOption } from './types';

// 멀티선택 필터 pill — 옵션 목록(코드+명칭+건수)은 feature 가 주입한다.

interface FilterPillProps {
  label: string;
  options: FilterOption[];
  values: string[];
  onChange: (values: string[]) => void;
  onRemove: () => void;
  emptyText?: string;
}

export function FilterPill({ label, options, values, onChange, onRemove, emptyText = '옵션 로딩 중…' }: FilterPillProps) {
  const toggle = (v: string) => {
    onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  };

  const summary = values.length === 0
    ? 'All'
    : values.length <= 2
      ? values.join(', ')
      : `${values.length} selected`;

  return (
    <div className="inline-flex h-8 items-center gap-1 rounded-full border border-outline-variant/40 bg-card pr-1 pl-3 text-[0.75rem]">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1.5 outline-none">
          <span className="font-medium text-foreground">{label}:</span>
          <span className="text-muted-foreground">{summary}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-64 w-64 overflow-y-auto">
          {options.length === 0 && (
            <div className="px-2 py-1.5 text-[0.72rem] text-muted-foreground">{emptyText}</div>
          )}
          {options.map((opt) => (
            <DropdownMenuCheckboxItem
              key={opt.code}
              checked={values.includes(opt.code)}
              onCheckedChange={() => toggle(opt.code)}
              onSelect={(e) => e.preventDefault()}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="truncate">
                  {opt.code}
                  {opt.name && opt.name !== opt.code && (
                    <span className="ml-1 text-muted-foreground">{opt.name}</span>
                  )}
                </span>
                {opt.count !== undefined && (
                  <span className="shrink-0 tabular-nums text-[0.65rem] text-muted-foreground">
                    {opt.count.toLocaleString()}
                  </span>
                )}
              </span>
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        onClick={onRemove}
        className="flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
        aria-label="Remove filter"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
