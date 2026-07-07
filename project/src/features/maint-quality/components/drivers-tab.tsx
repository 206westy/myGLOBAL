'use client';

import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { cn } from '@/lib/utils';
import { useFilterOptions, useReworkAgg } from '../hooks/use-rework-queries';
import { useGlobalFilterParams } from '../hooks/use-global-filters';
import { pareto } from '../lib/metrics';
import { monthToDateFrom, monthToDateTo } from '../lib/date';
import { METRIC_COLORS } from '../constants/indices';
import { type DimensionKey } from '../lib/types';
import { EChart, AXIS_LABEL, SPLIT_LINE, TOOLTIP_STYLE } from '@/components/chart-kit/echart';

// Drivers: 파레토(80/20) — 리워크가 어떤 결함/원인/파트군/모델에 집중되는지.

const DRIVER_DIMS: { key: DimensionKey; label: string }[] = [
  { key: 'defect_code',     label: 'Defect'     },
  { key: 'cause_code',      label: 'Cause'      },
  { key: 'part_group_code', label: 'Part Group' },
  { key: 'model_code',      label: 'Model'      },
  { key: 'module',          label: 'Module'     },
  { key: 'branch',          label: 'Branch'     },
];

const TOP_N = 15;

export function DriversTab() {
  const [dim, setDim] = useState<DimensionKey>('defect_code');
  const { filters, dateFromMonth, dateToMonth } = useGlobalFilterParams();
  const { data: agg, isLoading } = useReworkAgg({
    bucket: 'total',
    groupBy: dim,
    filters,
    dateFrom: monthToDateFrom(dateFromMonth),
    dateTo: monthToDateTo(dateToMonth),
  });
  const { data: options } = useFilterOptions();

  const rows = useMemo(() => {
    const names = new Map((options?.[dim] ?? []).map((o) => [o.code, o.name]));
    const all = pareto(
      (agg ?? [])
        .filter((p) => p.groupKey !== null)
        .map((p) => ({
          key: p.groupKey as string,
          label: names.get(p.groupKey as string) ?? (p.groupKey as string),
          reworkCnt: p.reworkCnt,
          orderCnt: p.orderCnt,
        })),
    );
    return all.slice(0, TOP_N);
  }, [agg, options, dim]);

  const option: EChartsOption = useMemo(() => ({
    animation: true,
    grid: { left: 56, right: 56, top: 32, bottom: 72 },
    tooltip: {
      trigger: 'axis',
      ...TOOLTIP_STYLE,
      formatter: (params: unknown) => {
        const arr = params as { dataIndex: number }[];
        const r = rows[arr[0]?.dataIndex];
        if (!r) return '';
        return `<b>${r.key}</b> ${r.label !== r.key ? r.label : ''}<br/>`
          + `Reworks: <b>${r.reworkCnt.toLocaleString()}</b> / Orders: ${r.orderCnt.toLocaleString()}<br/>`
          + `Rework Rate: <b>${r.reworkRate}%</b> · Cumulative: ${r.cumPct}%`;
      },
    },
    xAxis: {
      type: 'category',
      data: rows.map((r) => r.key),
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { ...AXIS_LABEL, rotate: 30 },
    },
    yAxis: [
      {
        type: 'value', name: 'Rework Count',
        nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -28] },
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
        splitLine: SPLIT_LINE,
      },
      {
        type: 'value', name: 'Cum %', min: 0, max: 100, position: 'right',
        nameTextStyle: { ...AXIS_LABEL, padding: [0, -20, 0, 0] },
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: 'Reworks', type: 'bar', yAxisIndex: 0,
        itemStyle: { color: METRIC_COLORS.rework_rate, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 26,
        data: rows.map((r) => r.reworkCnt),
      },
      {
        name: 'Cumulative %', type: 'line', yAxisIndex: 1, smooth: true,
        symbol: 'circle', symbolSize: 5,
        lineStyle: { width: 1.5, color: METRIC_COLORS.order_cnt },
        itemStyle: { color: METRIC_COLORS.order_cnt },
        markLine: {
          silent: true, symbol: 'none',
          lineStyle: { color: 'hsl(251 10% 55%)', type: 'dotted' },
          label: { formatter: '80%', ...AXIS_LABEL },
          data: [{ yAxis: 80 }],
        },
        data: rows.map((r) => r.cumPct),
      },
    ],
  }), [rows]);

  return (
    <SectionCard className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">
            Rework Drivers — Pareto Analysis
          </h3>
          <p className="text-[0.7rem] text-muted-foreground">
            누적 80% 라인 좌측 항목이 개선 우선순위 (80/20)
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-surface-container-low p-1">
          {DRIVER_DIMS.map((d) => (
            <button
              key={d.key}
              onClick={() => setDim(d.key)}
              className={cn(
                'rounded-full px-3 py-1 text-[0.72rem] font-medium transition-colors',
                dim === d.key
                  ? 'bg-card font-semibold text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <div className="flex h-[360px] items-center justify-center text-sm text-muted-foreground">
          데이터 로딩 중…
        </div>
      ) : (
        <EChart option={option} className="h-[360px] w-full" />
      )}
    </SectionCard>
  );
}
