'use client';

import { Plus, RotateCcw, ChevronLeft, ChevronRight, GitCompareArrows } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { MonthRangePicker } from '@/components/chart-kit/month-range-picker';
import { cn } from '@/lib/utils';
import { DIMENSION_INDICES } from '../constants/indices';
import { type DimensionKey } from '../lib/types';
import { useGlobalFilters } from '../hooks/use-global-filters';
import { useMaintQualityTab } from '../hooks/use-maint-quality-tab';
import {
  useComparePeriod,
  COMPARE_PRESETS,
  currentMonth,
  shiftMonth,
} from '../hooks/use-compare-period';
import { filtersToRecord } from '../hooks/use-rework-cards';
import { FilterPill } from './filter-pill';

// Explorer 외 탭 공용 전역 필터 바: 년월 범위 + 디멘전 필터 pill.
// Breakdown 탭에서는 range picker 대신 비교 기간(기준월 + 구간 프리셋)을 노출한다.

export function GlobalFilterBar() {
  const { filters, dateFrom, dateTo, addFilter, removeFilter, setFilterValues, setDateRange, clearAll } =
    useGlobalFilters();
  const activeTab = useMaintQualityTab((s) => s.activeTab);
  const isBreakdown = activeTab === 'detail';

  const available = DIMENSION_INDICES.filter(
    (d) => !filters.some((f) => f.dimension === d.key),
  );
  const hasAny = filters.length > 0 || dateFrom !== null || dateTo !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isBreakdown ? (
        <ComparePeriodControl />
      ) : (
        <MonthRangePicker from={dateFrom} to={dateTo} onChange={setDateRange} />
      )}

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

      {hasAny && !isBreakdown && (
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

// 비교 기간: 기준월 스테퍼(◀ YYYY-MM ▶, 현재월 상한) + 구간 프리셋(1M/3M/6M/1Y).
function ComparePeriodControl() {
  const { anchor, months, setAnchor, setMonths } = useComparePeriod();
  const atCurrent = anchor >= currentMonth();

  return (
    <div className="inline-flex h-8 items-center gap-2 rounded-full border border-outline-variant/40 bg-card pr-1 pl-3 text-[0.75rem]">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <GitCompareArrows className="h-3.5 w-3.5 text-muted-foreground" />
        Compare
      </span>
      <span className="h-4 w-px bg-outline-variant/40" />

      <div className="flex items-center gap-0.5">
        <button
          onClick={() => setAnchor(shiftMonth(anchor, -1))}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[3.6rem] text-center font-medium tabular-nums text-foreground">{anchor}</span>
        <button
          onClick={() => !atCurrent && setAnchor(shiftMonth(anchor, 1))}
          disabled={atCurrent}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-0.5 rounded-full bg-surface-container-low p-0.5">
        {COMPARE_PRESETS.map((p) => (
          <button
            key={p.value}
            onClick={() => setMonths(p.value)}
            className={cn(
              'rounded-full px-2 py-0.5 text-[0.7rem] font-medium transition-colors',
              months === p.value
                ? 'bg-card font-semibold text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
