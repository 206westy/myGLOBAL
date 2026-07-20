'use client';

import { useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { X, Percent, Repeat2, Hash, Timer, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { useReworkCards, filtersToRecord } from '../hooks/use-rework-cards';
import { useReworkAgg, useFilterOptions } from '../hooks/use-rework-queries';
import { granularityForRange, rollup, summarize } from '../lib/metrics';
import { monthToDateFrom, monthToDateTo } from '../lib/date';
import { METRIC_INDICES, METRIC_COLORS, DIMENSION_INDICES } from '../constants/indices';
import { type AggPoint, type ChartCardConfig, type MetricKey } from '../lib/types';
import { MonthRangePicker } from '@/components/chart-kit/month-range-picker';
import { FilterPill } from './filter-pill';
import { ReworkChart, type CompareGroup } from './rework-chart';

const METRIC_ICONS: Record<MetricKey, typeof Percent> = {
  rework_rate: Percent,
  rework_cnt: Repeat2,
  order_cnt: Hash,
  rework_hours: Timer,
  escalation_rate: TrendingUp,
};

interface ChartCardProps {
  card: ChartCardConfig;
  removable: boolean;
}

export function ChartCard({ card, removable }: ChartCardProps) {
  const removeCard = useReworkCards((s) => s.removeCard);
  const removeMetric = useReworkCards((s) => s.removeMetric);
  const removeFilter = useReworkCards((s) => s.removeFilter);
  const setFilterValues = useReworkCards((s) => s.setFilterValues);
  const setDateRange = useReworkCards((s) => s.setDateRange);
  const setBrushRange = useReworkCards((s) => s.setBrushRange);

  const { setNodeRef, isOver } = useDroppable({
    id: `mq-chart-${card.id}`,
    data: { zone: 'chart', cardId: card.id },
  });

  // 한 디멘전에서 값을 2개 이상 선택하면 "비교" 의도 → 그 디멘전으로 시리즈를 분리한다.
  const compareFilter = card.filters.find((f) => f.values.length >= 2);
  const compareDim = compareFilter?.dimension;

  const { data: agg, isLoading } = useReworkAgg({
    bucket: 'month',
    groupBy: compareDim,
    filters: filtersToRecord(card.filters),
    dateFrom: monthToDateFrom(card.dateFrom),
    dateTo: monthToDateTo(card.dateTo),
  });
  const { data: options } = useFilterOptions();

  const [startPct, endPct] = card.brushRange;

  const { points, groups, granularity, kpis } = useMemo(() => {
    const rows = agg ?? [];
    const monthCount = new Set(rows.map((p) => p.period)).size;
    const monthsInView = Math.max(1, ((endPct - startPct) / 100) * monthCount);
    const g = granularityForRange(monthsInView);
    const merged = rollup(rows, g);

    let grps: CompareGroup[] | undefined;
    if (compareDim) {
      const names = new Map((options?.[compareDim] ?? []).map((o) => [o.code, o.name]));
      const byKey = new Map<string, AggPoint[]>();
      for (const p of rows) {
        if (p.groupKey === null) continue;
        byKey.set(p.groupKey, [...(byKey.get(p.groupKey) ?? []), p]);
      }
      grps = [...byKey.entries()].map(([key, groupRows]) => ({
        key,
        label: names.get(key) ?? key,
        points: rollup(groupRows, g),
      }));
    }

    return { points: merged, groups: grps, granularity: g, kpis: summarize(merged) };
  }, [agg, options, compareDim, startPct, endPct]);

  const compareLabel = compareDim
    ? DIMENSION_INDICES.find((d) => d.key === compareDim)?.label
    : null;
  const filterSummary = card.filters.length === 0
    ? 'No filters — full dataset'
    : compareLabel
      ? `Comparing by ${compareLabel} (${compareFilter?.values.length})`
      : card.filters.map((f) => `${f.dimension}=${f.values.length === 0 ? 'All' : f.values.length}`).join(' · ');

  const hasActive = card.metrics.length > 0 || card.filters.length > 0;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'h-full rounded-2xl transition-shadow',
        isOver && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
      )}
    >
      <SectionCard className="flex h-full flex-col overflow-hidden">
        <div className="rgl-card-handle flex shrink-0 cursor-move items-center justify-between border-b border-outline-variant/20 px-5 py-3 select-none">
          <div className="flex items-center gap-2">
            <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">
              Maint Rework Chart
            </h3>
            <span className="text-[0.7rem] text-muted-foreground">{filterSummary}</span>
          </div>
          <div className="flex items-center gap-2">
            <MonthRangePicker
              from={card.dateFrom}
              to={card.dateTo}
              onChange={(from, to) => setDateRange(card.id, from, to)}
            />
            {removable && (
            <button
              onClick={() => removeCard(card.id)}
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
              aria-label="Remove chart"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 pb-1 pt-3">
          {!hasActive ? (
            <span className="text-[0.7rem] text-muted-foreground">
              왼쪽 팔레트에서 메트릭 또는 디멘전을 끌어다 놓으세요
            </span>
          ) : (
            <>
              {card.metrics.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {METRIC_INDICES.filter((m) => card.metrics.includes(m.key as MetricKey)).map((m) => {
                    const Icon = METRIC_ICONS[m.key as MetricKey];
                    return (
                      <span
                        key={m.key}
                        className="inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 pr-1 text-[0.72rem] font-medium"
                        style={{
                          borderColor: METRIC_COLORS[m.key],
                          color: METRIC_COLORS[m.key],
                          backgroundColor: `${METRIC_COLORS[m.key]}14`,
                        }}
                      >
                        <Icon className="h-3 w-3" />
                        {m.label}
                        <button
                          onClick={() => removeMetric(card.id, m.key as MetricKey)}
                          className="ml-1 flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
              {card.metrics.length > 0 && card.filters.length > 0 && (
                <span className="h-4 w-px bg-outline-variant/40" />
              )}
              {card.filters.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {card.filters.map((f) => (
                    <FilterPill
                      key={f.dimension}
                      dimension={f.dimension}
                      values={f.values}
                      onChange={(values) => setFilterValues(card.id, f.dimension, values)}
                      onRemove={() => removeFilter(card.id, f.dimension)}
                      contextFilters={filtersToRecord(card.filters)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-4 gap-3 px-5 pt-4">
          <KpiBlock label="Rework Rate" value={`${kpis.reworkRate}%`} />
          <KpiBlock label="Reworks" value={kpis.reworkCnt.toLocaleString()} />
          <KpiBlock label="Orders" value={kpis.orderCnt.toLocaleString()} />
          <KpiBlock label="Rework Hours" value={`${kpis.reworkHours.toLocaleString()}h`} />
        </div>

        <div className="min-h-0 flex-1 px-2 pb-3 pt-4">
          {isLoading ? (
            <div className="flex h-full items-center justify-center text-[0.75rem] text-muted-foreground">
              데이터 로딩 중…
            </div>
          ) : (
            <ReworkChart
              points={points}
              groups={groups}
              metrics={card.metrics}
              granularity={granularity}
              brushRange={card.brushRange}
              onBrushChange={(range) => setBrushRange(card.id, range)}
            />
          )}
        </div>
      </SectionCard>
    </div>
  );
}

function KpiBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low/40 px-3 py-2">
      <div className="text-[0.6rem] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 font-headline text-base font-bold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}
