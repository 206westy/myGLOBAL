'use client';

import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { cn } from '@/lib/utils';
import { useReworkAgg } from '../hooks/use-rework-queries';
import { useGlobalFilterParams } from '../hooks/use-global-filters';
import { monthToDateFrom, monthToDateTo } from '../lib/date';
import { type DimensionKey } from '../lib/types';
import { EChart, AXIS_LABEL, TOOLTIP_STYLE } from '@/components/chart-kit/echart';

// Heatmap: 디멘전 × 월 리워크율 히트맵 — 어느 라인/모델이 언제 악화되는지 시계열 패턴.

const HEAT_DIMS: { key: DimensionKey; label: string }[] = [
  { key: 'customer_line_code', label: 'Customer Line' },
  { key: 'branch',             label: 'Branch'        },
  { key: 'model_code',         label: 'Model'         },
  { key: 'country_code',       label: 'Country'       },
];

const TOP_N = 20;
const MIN_ORDERS = 5; // 표본이 너무 작으면 rate 가 요동 — 노이즈 컷

export function HeatmapTab() {
  const [dim, setDim] = useState<DimensionKey>('customer_line_code');
  const { filters, dateFromMonth, dateToMonth } = useGlobalFilterParams();
  const { data: agg, isLoading } = useReworkAgg({
    bucket: 'month',
    groupBy: dim,
    filters,
    dateFrom: monthToDateFrom(dateFromMonth),
    dateTo: monthToDateTo(dateToMonth),
  });

  const { months, keys, cells } = useMemo(() => {
    const rows = (agg ?? []).filter((p) => p.period && p.groupKey);
    const monthSet = [...new Set(rows.map((p) => (p.period as string).slice(0, 7)))].sort();

    const byKey = new Map<string, { rework: number; order: number }>();
    for (const p of rows) {
      const cur = byKey.get(p.groupKey as string) ?? { rework: 0, order: 0 };
      cur.rework += p.reworkCnt;
      cur.order += p.orderCnt;
      byKey.set(p.groupKey as string, cur);
    }
    const topKeys = [...byKey.entries()]
      .sort((a, b) => b[1].rework - a[1].rework)
      .slice(0, TOP_N)
      .map(([k]) => k);

    const data: [number, number, number | null][] = [];
    for (const p of rows) {
      const x = monthSet.indexOf((p.period as string).slice(0, 7));
      const y = topKeys.indexOf(p.groupKey as string);
      if (x < 0 || y < 0) continue;
      const rate = p.orderCnt >= MIN_ORDERS ? +((p.reworkCnt / p.orderCnt) * 100).toFixed(1) : null;
      data.push([x, y, rate]);
    }
    return { months: monthSet, keys: topKeys, cells: data };
  }, [agg]);

  const option: EChartsOption = useMemo(() => ({
    animation: true,
    grid: { left: 130, right: 60, top: 16, bottom: 48 },
    tooltip: {
      position: 'top',
      ...TOOLTIP_STYLE,
      formatter: (p: unknown) => {
        const v = (p as { value: [number, number, number | null] }).value;
        return `<b>${keys[v[1]]}</b> · ${months[v[0]]}<br/>Rework Rate: <b>${v[2] === null ? 'n<5' : `${v[2]}%`}</b>`;
      },
    },
    xAxis: {
      type: 'category', data: months,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { ...AXIS_LABEL, rotate: 45 },
      splitArea: { show: true },
    },
    yAxis: {
      type: 'category', data: keys, inverse: true,
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { ...AXIS_LABEL, width: 110, overflow: 'truncate' as const },
      splitArea: { show: true },
    },
    visualMap: {
      min: 0, max: 30, calculable: true, orient: 'vertical', right: 0, top: 'center',
      itemHeight: 120,
      inRange: { color: ['#F5F3FF', '#C4B5FD', '#7C5CE8', '#4C1D95'] },
      textStyle: AXIS_LABEL,
      formatter: '{value}%',
    },
    series: [{
      name: 'Rework Rate', type: 'heatmap',
      data: cells,
      label: { show: false },
      emphasis: { itemStyle: { shadowBlur: 6, shadowColor: 'rgba(95,58,221,0.4)' } },
    }],
  }), [months, keys, cells]);

  return (
    <SectionCard className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">
            Rework Rate Heatmap — {HEAT_DIMS.find((d) => d.key === dim)?.label} × Month
          </h3>
          <p className="text-[0.7rem] text-muted-foreground">
            리워크 상위 {TOP_N}개 항목. 진한 보라 = 리워크율 높음 (표본 {MIN_ORDERS}건 미만은 공백)
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-surface-container-low p-1">
          {HEAT_DIMS.map((d) => (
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
        <div className="flex h-[480px] items-center justify-center text-sm text-muted-foreground">
          데이터 로딩 중…
        </div>
      ) : (
        <EChart option={option} className="h-[480px] w-full" />
      )}
    </SectionCard>
  );
}
