'use client';

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption, ECharts } from 'echarts';

// 정적 옵션용 경량 ECharts 래퍼 (Overview/Drivers/Heatmap 탭 공용).
// 브러시 연동이 필요한 Explorer 차트는 rework-chart.tsx 를 사용한다.

export function EChart({ option, className }: { option: EChartsOption; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<ECharts | null>(null);
  const optionRef = useRef<EChartsOption>(option);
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
    instance.setOption(optionRef.current, true);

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
  }, []);

  useEffect(() => {
    const inst = instanceRef.current;
    if (!inst || inst.isDisposed()) return;
    try {
      inst.setOption(option, true);
    } catch { /* 임시 detach */ }
  }, [option]);

  return <div ref={containerRef} className={className ?? 'h-full min-h-[240px] w-full'} />;
}

// 공용 툴팁/축 스타일 (workload-chart 디자인 토큰과 동일)
export const AXIS_LABEL = { color: 'hsl(251 10% 30%)', fontSize: 10 };
export const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255,255,255,0.96)',
  borderColor: 'hsl(255 20% 81% / 0.4)',
  borderWidth: 1,
  textStyle: { color: 'hsl(251 10% 30%)', fontSize: 11 },
  extraCssText: 'box-shadow: 0px 8px 20px rgba(25,28,30,0.08); border-radius: 0.75rem;',
} as const;
export const SPLIT_LINE = { lineStyle: { color: 'hsl(255 20% 81% / 0.4)', type: 'dashed' as const } };
