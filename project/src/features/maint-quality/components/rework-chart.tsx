'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption, ECharts } from 'echarts';
import { METRIC_COLORS, METRIC_INDICES, COMPARE_COLORS } from '../constants/indices';
import { isRateMetric, type MetricPoint } from '../lib/metrics';
import { type Granularity, type MetricKey } from '../lib/types';

// FCST(workload-chart) 스타일:
//  - 단일 모드: rate 지표 = 상단 grid 라인(+영역), count 지표 = 하단 grid 바
//  - 비교 모드(디멘전 값 2개 이상 선택): 첫 번째 메트릭을 시리즈로 분리해 값끼리 비교
// 하단 dataZoom 슬라이더(보라 액센트) 공통.

export interface CompareGroup {
  key: string;
  label: string;
  points: MetricPoint[];
}

interface ReworkChartProps {
  points: MetricPoint[];
  groups?: CompareGroup[];          // 존재하면 비교 모드
  metrics: MetricKey[];
  granularity: Granularity;
  brushRange: [number, number];
  onBrushChange: (range: [number, number]) => void;
}

const METRIC_LABEL = Object.fromEntries(METRIC_INDICES.map((m) => [m.key, m.label]));

const AXIS_LABEL = { color: 'hsl(251 10% 30%)', fontSize: 10 };
const SPLIT_LINE = { lineStyle: { color: 'hsl(255 20% 81% / 0.4)', type: 'dashed' as const } };
const TOOLTIP = {
  trigger: 'axis' as const,
  axisPointer: { type: 'cross' as const, label: { backgroundColor: 'hsl(251 10% 30%)' } },
  backgroundColor: 'rgba(255,255,255,0.96)',
  borderColor: 'hsl(255 20% 81% / 0.4)',
  borderWidth: 1,
  textStyle: { color: 'hsl(251 10% 30%)', fontSize: 11 },
  extraCssText: 'box-shadow: 0px 8px 20px rgba(25,28,30,0.08); border-radius: 0.75rem;',
};

function buildMetricsOption(
  points: MetricPoint[],
  metrics: MetricKey[],
  startPct: number,
  endPct: number,
): EChartsOption {
  const periods = points.map((p) => p.period);
  const rateMetrics = metrics.filter((m) => isRateMetric(m));
  const countMetrics = metrics.filter((m) => !isRateMetric(m));
  const hasBars = countMetrics.length > 0;
  const series: EChartsOption['series'] = [];

  rateMetrics.forEach((m, i) => {
    series.push({
      name: METRIC_LABEL[m],
      type: 'line',
      xAxisIndex: 0,
      yAxisIndex: 0,
      smooth: true,
      symbol: 'circle',
      symbolSize: 5,
      lineStyle: { width: m === 'rework_rate' ? 2 : 1.5, color: METRIC_COLORS[m], type: i === 0 ? 'solid' : 'dashed' },
      itemStyle: { color: METRIC_COLORS[m] },
      ...(m === 'rework_rate' && {
        areaStyle: {
          color: {
            type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(95, 58, 221, 0.18)' },
              { offset: 1, color: 'rgba(95, 58, 221, 0)' },
            ],
          },
        },
      }),
      data: points.map((p) => p[m]),
    });
  });

  countMetrics.forEach((m) => {
    series.push({
      name: METRIC_LABEL[m],
      type: 'bar',
      xAxisIndex: hasBars ? 1 : 0,
      yAxisIndex: hasBars ? 2 : 0,
      itemStyle: { color: METRIC_COLORS[m], borderRadius: [3, 3, 0, 0] },
      barMaxWidth: 18,
      data: points.map((p) => p[m]),
    });
  });

  const grid = hasBars
    ? [
        { left: 56, right: 56, top: 36, height: '52%' },
        { left: 56, right: 56, top: '70%', height: '20%' },
      ]
    : [{ left: 56, right: 56, top: 36, bottom: 56 }];

  const xAxisBase = {
    type: 'category' as const,
    data: periods,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: AXIS_LABEL,
    splitLine: { show: false },
  };
  const xAxis = hasBars
    ? [{ ...xAxisBase, gridIndex: 0 }, { ...xAxisBase, gridIndex: 1 }]
    : [{ ...xAxisBase, gridIndex: 0 }];

  const yAxis: EChartsOption['yAxis'] = [
    {
      gridIndex: 0,
      name: 'Rate %',
      nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -32] },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: AXIS_LABEL,
      splitLine: SPLIT_LINE,
    },
    { gridIndex: 0, position: 'right', show: false },
  ];
  if (hasBars) {
    yAxis.push({
      gridIndex: 1,
      name: 'Count',
      nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -28] },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: AXIS_LABEL,
      splitLine: SPLIT_LINE,
    });
  }

  const zoomXAxisIndex = hasBars ? [0, 1] : [0];

  return {
    animation: true,
    grid,
    tooltip: TOOLTIP,
    axisPointer: { link: [{ xAxisIndex: 'all' }], label: { show: true } },
    legend: { show: false },
    xAxis,
    yAxis,
    dataZoom: [
      { type: 'inside', xAxisIndex: zoomXAxisIndex, zoomLock: false, start: startPct, end: endPct },
      {
        type: 'slider', xAxisIndex: zoomXAxisIndex, height: 18, bottom: 6,
        borderColor: 'transparent', backgroundColor: 'hsl(255 20% 81% / 0.15)',
        fillerColor: 'rgba(95,58,221,0.15)', handleStyle: { color: '#5F3ADD' },
        textStyle: { color: 'hsl(251 10% 30%)', fontSize: 9 },
        start: startPct, end: endPct,
      },
    ],
    series,
  };
}

function buildCompareOption(
  groups: CompareGroup[],
  metric: MetricKey,
  startPct: number,
  endPct: number,
): EChartsOption {
  // 그룹 간 기간 축 통일 (없는 기간은 null → 라인 끊김으로 표현)
  const periods = [...new Set(groups.flatMap((g) => g.points.map((p) => p.period)))].sort();
  const isRate = isRateMetric(metric);

  const series: EChartsOption['series'] = groups.map((g, i) => {
    const byPeriod = new Map(g.points.map((p) => [p.period, p[metric]]));
    const data = periods.map((p) => byPeriod.get(p) ?? null);
    const color = COMPARE_COLORS[i % COMPARE_COLORS.length];
    return isRate
      ? {
          name: g.label,
          type: 'line' as const,
          smooth: true,
          symbol: 'circle' as const,
          symbolSize: 5,
          connectNulls: false,
          lineStyle: { width: 2, color },
          itemStyle: { color },
          data,
        }
      : {
          name: g.label,
          type: 'bar' as const,
          itemStyle: { color, borderRadius: [3, 3, 0, 0] as [number, number, number, number] },
          barMaxWidth: 14,
          data,
        };
  });

  return {
    animation: true,
    grid: { left: 56, right: 24, top: 44, bottom: 56 },
    tooltip: TOOLTIP,
    legend: {
      show: true, top: 0, right: 0, itemWidth: 10, itemHeight: 10,
      textStyle: { ...AXIS_LABEL, fontSize: 10 },
    },
    xAxis: {
      type: 'category',
      data: periods,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: AXIS_LABEL,
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      name: METRIC_LABEL[metric],
      nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -32] },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: AXIS_LABEL,
      splitLine: SPLIT_LINE,
    },
    dataZoom: [
      { type: 'inside', zoomLock: false, start: startPct, end: endPct },
      {
        type: 'slider', height: 18, bottom: 6,
        borderColor: 'transparent', backgroundColor: 'hsl(255 20% 81% / 0.15)',
        fillerColor: 'rgba(95,58,221,0.15)', handleStyle: { color: '#5F3ADD' },
        textStyle: { color: 'hsl(251 10% 30%)', fontSize: 9 },
        start: startPct, end: endPct,
      },
    ],
    series,
  };
}

export function ReworkChart({ points, groups, metrics, granularity, brushRange, onBrushChange }: ReworkChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<ECharts | null>(null);
  const optionRef = useRef<EChartsOption | null>(null);
  const handlerRef = useRef<((p: { batch?: { start: number; end: number }[]; start?: number; end?: number }) => void) | null>(null);

  const [startPct, endPct] = brushRange;
  const compareMode = (groups?.length ?? 0) > 0;
  const primaryMetric = metrics[0] ?? 'rework_rate';

  const option: EChartsOption = useMemo(
    () =>
      compareMode
        ? buildCompareOption(groups as CompareGroup[], primaryMetric, startPct, endPct)
        : buildMetricsOption(points, metrics, startPct, endPct),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points, groups, compareMode, primaryMetric, metrics.join(','), startPct, endPct],
  );

  optionRef.current = option;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const existing = echarts.getInstanceByDom(el);
    if (existing) {
      try { existing.dispose(); } catch { /* ignore */ }
    }

    const instance = echarts.init(el, undefined, { renderer: 'canvas' });
    instanceRef.current = instance;
    if (optionRef.current) instance.setOption(optionRef.current, true);

    instance.on('dataZoom', (params) => {
      handlerRef.current?.(params as { batch?: { start: number; end: number }[]; start?: number; end?: number });
    });

    let rafId = 0;
    const resizeObs = new ResizeObserver(() => {
      // react-grid-layout transform 중간 상태에서의 resize race 회피 (workload-chart 동일)
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (instance.isDisposed() || !el.isConnected) return;
        try { instance.resize(); } catch { /* 다음 프레임에 재시도됨 */ }
      });
    });
    resizeObs.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      instanceRef.current = null;
      try {
        if (!instance.isDisposed()) instance.dispose();
      } catch { /* DOM already gone */ }
    };
  }, []);

  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst || inst.isDisposed()) return;
    try {
      inst.setOption(option, true);
    } catch { /* 리사이즈 중 임시 detach — ResizeObserver 가 곧 다시 그림 */ }
  }, [option]);

  useEffect(() => {
    handlerRef.current = (params) => {
      const e = params.batch?.[0] ?? params;
      if (e.start === undefined || e.end === undefined) return;
      const nextStart = Math.max(0, Math.min(100, e.start));
      const nextEnd = Math.max(0, Math.min(100, e.end));
      if (Math.abs(nextStart - startPct) < 0.01 && Math.abs(nextEnd - endPct) < 0.01) return;
      onBrushChange([nextStart, nextEnd]);
    };
  }, [onBrushChange, startPct, endPct]);

  return (
    <div className="relative h-full">
      <div className="absolute right-4 top-2 z-10 rounded-full bg-surface-container-low px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground">
        {granularity}
      </div>
      <div ref={containerRef} className="h-full min-h-[200px] w-full" />
    </div>
  );
}
