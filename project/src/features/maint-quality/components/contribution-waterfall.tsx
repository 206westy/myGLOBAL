'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption, ECharts } from 'echarts';
import { AXIS_LABEL, SPLIT_LINE, TOOLTIP_STYLE } from '@/components/chart-kit/echart';
import { formatDelta, toWaterfallBars, type ContribRow } from '../lib/contribution';

// 기여도 워터폴(부동막대): 투명 base 스택 + 부호색 값 스택 + 브랜드 합계 막대.
// 자식 있는 막대 클릭 → 드릴다운. (색 역할: 악화=danger, 개선=success, 합계=brand)

const UP = '#EF4444';    // 악화 (+) — 시맨틱 danger
const DOWN = '#10B981';  // 개선 (−) — 시맨틱 success
const BRAND = '#5F3ADD'; // 합계 — 브랜드 퍼플 (의미 아님)

interface Props {
  rows: ContribRow[];
  onDrill: (code: string) => void;
}

export function ContributionWaterfall({ rows, onDrill }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<ECharts | null>(null);
  const optionRef = useRef<EChartsOption | null>(null);
  const drillRef = useRef(onDrill);
  drillRef.current = onDrill;

  const { bars, total } = useMemo(() => toWaterfallBars(rows), [rows]);

  // 클릭 핸들러는 마운트당 1회 등록되므로 최신 bars 를 ref 로 읽는다(stale closure 방지).
  const barsRef = useRef(bars);
  barsRef.current = bars;

  const option: EChartsOption = useMemo(() => {
    const categories = [...bars.map((b) => b.row.label), 'Total'];
    const baseData = [...bars.map((b) => b.base), Math.min(0, total)];
    const valueData = [
      ...bars.map((b) => ({
        value: b.value,
        itemStyle: { color: b.row.delta >= 0 ? UP : DOWN, borderRadius: [3, 3, 0, 0] as [number, number, number, number] },
      })),
      {
        value: Math.abs(total),
        itemStyle: { color: BRAND, borderRadius: [3, 3, 0, 0] as [number, number, number, number] },
      },
    ];
    const deltas = [...bars.map((b) => b.row.delta), total];

    return {
      animation: true,
      grid: { left: 48, right: 24, top: 28, bottom: 78 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        ...TOOLTIP_STYLE,
        formatter: (params: unknown) => {
          const arr = params as { dataIndex: number }[];
          const i = arr[0]?.dataIndex ?? 0;
          if (i >= bars.length) {
            return `<b>Total</b><br/>Contribution <b>${formatDelta(total)}</b>`;
          }
          const r = bars[i].row;
          const drill = r.hasChildren ? '<br/><span style="opacity:.6">Click to drill down</span>' : '';
          const rate = r.code === '__others__'
            ? ''
            : `<br/>Rework rate ${r.rateP0.toFixed(2)}% → ${r.rateP1.toFixed(2)}%`;
          const isNew = r.isNew ? ' <span style="color:#F59E0B">New</span>' : '';
          return `<b>${r.label}</b>${isNew}<br/>Contribution <b>${formatDelta(r.delta)}</b>${rate}${drill}`;
        },
      },
      xAxis: {
        type: 'category',
        data: categories,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { ...AXIS_LABEL, rotate: 32, interval: 0, width: 90, overflow: 'truncate' },
      },
      yAxis: {
        type: 'value',
        name: 'Contribution %p',
        nameTextStyle: { ...AXIS_LABEL, padding: [0, 0, 0, -20] },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { ...AXIS_LABEL, formatter: (v: number) => `${v}` },
        splitLine: SPLIT_LINE,
      },
      series: [
        {
          name: 'base',
          type: 'bar',
          stack: 'wf',
          itemStyle: { color: 'transparent' },
          emphasis: { disabled: true },
          silent: true,
          data: baseData,
        },
        {
          name: 'delta',
          type: 'bar',
          stack: 'wf',
          barMaxWidth: 40,
          cursor: 'pointer',
          label: {
            show: true,
            position: 'top',
            fontSize: 10,
            color: 'hsl(251 10% 30%)',
            formatter: (p: { dataIndex: number }) => formatDelta(deltas[p.dataIndex]),
          },
          data: valueData,
        },
      ],
    };
  }, [bars, total]);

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

    instance.on('click', (params) => {
      if (params.componentType !== 'series' || params.seriesName !== 'delta') return;
      const i = params.dataIndex as number;
      const bar = barsRef.current[i];
      if (bar?.row.hasChildren) drillRef.current(bar.row.code);
    });

    let rafId = 0;
    const resizeObs = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (instance.isDisposed() || !el.isConnected) return;
        try { instance.resize(); } catch { /* 다음 프레임 재시도 */ }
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
    // init once per mount; latest bars/onDrill read via refs, option applied by the effect below.
  }, []);

  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst || inst.isDisposed()) return;
    try { inst.setOption(option, true); } catch { /* 리사이즈 중 임시 detach */ }
  }, [option]);

  return <div ref={containerRef} className="h-[380px] w-full" />;
}
