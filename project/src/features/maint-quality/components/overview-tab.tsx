'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { useReworkAgg } from '../hooks/use-rework-queries';
import { useGlobalFilterParams } from '../hooks/use-global-filters';
import { pChartLimits, rollup, summarize } from '../lib/metrics';
import { monthToDateFrom, monthToDateTo } from '../lib/date';
import { DEGREE_COLORS, METRIC_COLORS } from '../constants/indices';
import { EChart, AXIS_LABEL, SPLIT_LINE, TOOLTIP_STYLE } from '@/components/chart-kit/echart';

// Overview: KPI + 리워크율 p-관리도(3σ) + 차수(1st/2nd/3rd) 구성 추이.
// p-관리도는 월별 변동이 정상 범위(공통원인)인지 이상신호(특수원인)인지 판별한다.

export function OverviewTab() {
  const { filters, dateFromMonth, dateToMonth } = useGlobalFilterParams();
  const { data: agg, isLoading } = useReworkAgg({
    bucket: 'month',
    filters,
    dateFrom: monthToDateFrom(dateFromMonth),
    dateTo: monthToDateTo(dateToMonth),
  });

  const { points, kpis, limits, momDelta } = useMemo(() => {
    const pts = rollup(agg ?? [], 'month');
    const lim = pChartLimits(pts);
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    return {
      points: pts,
      kpis: summarize(pts),
      limits: lim,
      momDelta: last && prev ? +(last.rework_rate - prev.rework_rate).toFixed(2) : null,
    };
  }, [agg]);

  const pChartOption: EChartsOption = useMemo(() => ({
    animation: true,
    grid: { left: 48, right: 24, top: 32, bottom: 28 },
    tooltip: { trigger: 'axis', ...TOOLTIP_STYLE },
    legend: { show: false },
    xAxis: {
      type: 'category',
      data: points.map((p) => p.period),
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
    },
    yAxis: {
      type: 'value', name: 'Rework Rate %',
      nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -24] },
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
      splitLine: SPLIT_LINE,
    },
    series: [
      {
        name: 'Rework Rate', type: 'line', smooth: true, symbol: 'circle', symbolSize: 6,
        lineStyle: { width: 2, color: METRIC_COLORS.rework_rate },
        itemStyle: {
          color: (params: { dataIndex: number }) =>
            limits[params.dataIndex]?.violation ? '#EF4444' : METRIC_COLORS.rework_rate,
        },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(95, 58, 221, 0.16)' },
              { offset: 1, color: 'rgba(95, 58, 221, 0)' },
            ],
          },
        },
        data: points.map((p) => p.rework_rate),
      },
      {
        name: 'UCL (3σ)', type: 'line', symbol: 'none', step: 'middle',
        lineStyle: { width: 1, color: '#EF4444', type: 'dashed' },
        data: limits.map((l) => l.ucl),
      },
      {
        name: 'Center (p̄)', type: 'line', symbol: 'none',
        lineStyle: { width: 1, color: 'hsl(251 10% 55%)', type: 'dotted' },
        data: limits.map((l) => l.center),
      },
      {
        name: 'LCL (3σ)', type: 'line', symbol: 'none', step: 'middle',
        lineStyle: { width: 1, color: '#10B981', type: 'dashed' },
        data: limits.map((l) => l.lcl),
      },
    ],
  }), [points, limits]);

  const degreeOption: EChartsOption = useMemo(() => ({
    animation: true,
    grid: { left: 48, right: 24, top: 32, bottom: 28 },
    tooltip: { trigger: 'axis', ...TOOLTIP_STYLE },
    legend: {
      top: 0, right: 0, itemWidth: 10, itemHeight: 10,
      textStyle: { ...AXIS_LABEL, fontSize: 10 },
    },
    xAxis: {
      type: 'category',
      data: points.map((p) => p.period),
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
    },
    yAxis: {
      type: 'value', name: 'Count',
      nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -24] },
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: AXIS_LABEL,
      splitLine: SPLIT_LINE,
    },
    series: (['rework_1st', 'rework_2nd', 'rework_3rd'] as const).map((key, i) => ({
      name: `${i + 1}${['st', 'nd', 'rd'][i]} Rework`,
      type: 'bar' as const,
      stack: 'degree',
      itemStyle: { color: DEGREE_COLORS[i], borderRadius: i === 2 ? [3, 3, 0, 0] : [0, 0, 0, 0] },
      barMaxWidth: 18,
      data: points.map((p) => p[key]),
    })),
  }), [points]);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        데이터 로딩 중…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi label="Rework Rate" value={`${kpis.reworkRate}%`}
          sub={momDelta === null ? undefined : `${momDelta > 0 ? '+' : ''}${momDelta}%p MoM`}
          subTone={momDelta !== null && momDelta > 0 ? 'bad' : 'good'} />
        <Kpi label="Total Reworks" value={kpis.reworkCnt.toLocaleString()} />
        <Kpi label="Maint Orders" value={kpis.orderCnt.toLocaleString()} />
        <Kpi label="Rework Hours" value={`${kpis.reworkHours.toLocaleString()}h`} />
        <Kpi label="Escalation Rate" value={`${kpis.escalationRate}%`}
          sub="2nd+3rd / all reworks" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard className="p-5">
          <ChartHeader
            title="Rework Rate Control Chart (p-chart)"
            desc="3σ 관리한계 초과(빨간 점) = 통계적 이상신호"
          />
          <EChart option={pChartOption} className="h-[300px] w-full" />
        </SectionCard>
        <SectionCard className="p-5">
          <ChartHeader
            title="Rework Degree Composition"
            desc="2nd/3rd 비중 증가 = 첫 수리 실패가 반복되는 신호"
          />
          <EChart option={degreeOption} className="h-[300px] w-full" />
        </SectionCard>
      </div>
    </div>
  );
}

function ChartHeader({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-2">
      <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">{title}</h3>
      <p className="text-[0.7rem] text-muted-foreground">{desc}</p>
    </div>
  );
}

function Kpi({ label, value, sub, subTone }: {
  label: string; value: string; sub?: string; subTone?: 'good' | 'bad';
}) {
  return (
    <SectionCard className="px-4 py-3">
      <div className="text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 font-headline text-xl font-bold tabular-nums text-foreground">{value}</div>
      {sub && (
        <div className={
          subTone === 'bad' ? 'mt-0.5 text-[0.68rem] font-medium text-red-500'
          : subTone === 'good' ? 'mt-0.5 text-[0.68rem] font-medium text-emerald-600'
          : 'mt-0.5 text-[0.68rem] text-muted-foreground'
        }>
          {sub}
        </div>
      )}
    </SectionCard>
  );
}
