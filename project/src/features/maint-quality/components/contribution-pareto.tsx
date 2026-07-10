'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChart, AXIS_LABEL, SPLIT_LINE, TOOLTIP_STYLE } from '@/components/chart-kit/echart';
import { toParetoRows, type ContribRow } from '../lib/contribution';

// 악화(+) 기여 Pareto — 누적 80% 라인 좌측이 개선 우선순위. (Drivers 탭과 동일 축 스타일)

const UP = '#EF4444';
const ACCENT = '#5F3ADD';

export function ContributionPareto({ rows }: { rows: ContribRow[] }) {
  const pareto = useMemo(() => toParetoRows(rows).slice(0, 12), [rows]);

  const option: EChartsOption = useMemo(() => ({
    animation: true,
    grid: { left: 48, right: 48, top: 24, bottom: 78 },
    tooltip: {
      trigger: 'axis',
      ...TOOLTIP_STYLE,
      formatter: (params: unknown) => {
        const arr = params as { dataIndex: number }[];
        const r = pareto[arr[0]?.dataIndex];
        if (!r) return '';
        return `<b>${r.label}</b><br/>Contribution <b>+${r.delta.toFixed(2)}%p</b> · Cumulative ${r.cumPct}%`;
      },
    },
    xAxis: {
      type: 'category',
      data: pareto.map((r) => r.label),
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { ...AXIS_LABEL, rotate: 32, interval: 0, width: 84, overflow: 'truncate' },
    },
    yAxis: [
      {
        type: 'value', name: 'Contribution %p',
        nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -20] },
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
        splitLine: SPLIT_LINE,
      },
      {
        type: 'value', name: 'Cumulative %', min: 0, max: 100, position: 'right',
        nameTextStyle: { ...AXIS_LABEL, padding: [0, -18, 0, 0] },
        axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: 'Contribution', type: 'bar', yAxisIndex: 0,
        itemStyle: { color: UP, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 26,
        data: pareto.map((r) => r.delta),
      },
      {
        name: 'Cumulative %', type: 'line', yAxisIndex: 1, smooth: true,
        symbol: 'circle', symbolSize: 5,
        lineStyle: { width: 1.5, color: ACCENT },
        itemStyle: { color: ACCENT },
        markLine: {
          silent: true, symbol: 'none',
          lineStyle: { color: 'hsl(251 10% 55%)', type: 'dotted' },
          label: { formatter: '80%', ...AXIS_LABEL },
          data: [{ yAxis: 80 }],
        },
        data: pareto.map((r) => r.cumPct),
      },
    ],
  }), [pareto]);

  if (pareto.length === 0) {
    return (
      <div className="flex h-[380px] items-center justify-center text-sm text-muted-foreground">
        No worsening (+) contributors
      </div>
    );
  }

  return <EChart option={option} className="h-[380px] w-full" />;
}
