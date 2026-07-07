'use client';

import { Plus, RotateCcw } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { MonthRangePicker } from '@/components/chart-kit/month-range-picker';
import { DIMENSION_INDICES } from '../constants/indices';
import { type DimensionKey } from '../lib/types';
import { useGlobalFilters } from '../hooks/use-global-filters';
import { filtersToRecord } from '../hooks/use-rework-cards';
import { FilterPill } from './filter-pill';

// Explorer 외 탭 공용 전역 필터 바: 년월 범위 + 디멘전 필터 pill.

export function GlobalFilterBar() {
  const { filters, dateFrom, dateTo, addFilter, removeFilter, setFilterValues, setDateRange, clearAll } =
    useGlobalFilters();

  const available = DIMENSION_INDICES.filter(
    (d) => !filters.some((f) => f.dimension === d.key),
  );
  const hasAny = filters.length > 0 || dateFrom !== null || dateTo !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <MonthRangePicker from={dateFrom} to={dateTo} onChange={setDateRange} />

      {filters.map((f) => (
        <FilterPill
          key={f.dimension}
          dimension={f.dimension}
          values={f.values}
          onChange={(values) => setFilterValues(f.dimension, values)}
          onRemove={() => removeFilter(f.dimension)}
          contextFilters={filtersToRecord(filters)}
        />
      ))}

      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-outline-variant/50 px-3 text-[0.72rem] font-medium text-muted-foreground outline-none transition-colors hover:border-primary/40 hover:text-primary">
          <Plus className="h-3 w-3" />
          Add filter
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-64 w-48 overflow-y-auto">
          {available.map((d) => (
            <DropdownMenuItem key={d.key} onSelect={() => addFilter(d.key as DimensionKey)}>
              {d.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {hasAny && (
        <button
          onClick={clearAll}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.72rem] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      )}
    </div>
  );
}
