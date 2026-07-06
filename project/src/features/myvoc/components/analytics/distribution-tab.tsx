'use client';

import { useState, useRef } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { cn } from '@/lib/utils';
import { ChartCard, EmptyState } from './chart-card';

const BAR_COLOR = '#3B82F6';

type DistDim = 'bt' | 'mtype' | 'customer' | 'line' | 'country';

const DIST_DIMS: { key: DistDim; label: string; title: string }[] = [
  { key: 'bt',       label: 'Business Type', title: 'Business Type별 미팅 수' },
  { key: 'mtype',    label: '미팅 종류',      title: '미팅 종류별 미팅 수' },
  { key: 'customer', label: '고객사',         title: '고객사별 미팅 수' },
  { key: 'line',     label: '라인',           title: '라인별 미팅 분포 — 문제/불량 대응 집중도' },
  { key: 'country',  label: '국가',           title: '국가별 미팅 수' },
];

export interface DistributionData {
  btStat: { model: string; count: number }[];
  typeStat: { type: string; count: number }[];
  customers: { customer: string; count: number }[];
  countries: { country: string; count: number }[];
  lineData: { line: string; problem: number; others: number; total: number }[];
}

export function DistributionTab({
  data,
  periodSubtitle,
}: {
  data: DistributionData;
  periodSubtitle?: string;
}) {
  const [dim, setDim] = useState<DistDim>('bt');
  const [lineZoom, setLineZoom] = useState(48);
  const lineScrollRef = useRef<HTMLDivElement>(null);
  const panRef = useRef({ down: false, startX: 0, startScroll: 0 });

  const { btStat, typeStat, customers, countries, lineData } = data;
  const active = DIST_DIMS.find((d) => d.key === dim);

  const segmented = (
    <div className="flex items-center rounded-full border border-outline-variant/30 p-0.5">
      {DIST_DIMS.map((d) => (
        <button
          key={d.key}
          onClick={() => setDim(d.key)}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs whitespace-nowrap transition-colors',
            dim === d.key
              ? 'bg-primary text-primary-foreground font-medium'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {d.label}
        </button>
      ))}
    </div>
  );

  const zoomControls = dim === 'line' && (
    <div className="flex items-center gap-1">
      <button
        onClick={() => setLineZoom((z) => Math.max(z - 12, 24))}
        disabled={lineZoom <= 24}
        className="flex h-7 w-7 items-center justify-center rounded border border-outline-variant/30 text-muted-foreground hover:bg-surface-container-low disabled:opacity-30 disabled:cursor-not-allowed"
      >−</button>
      <span className="text-xs text-muted-foreground w-10 text-center">
        {Math.round((lineZoom / 48) * 100)}%
      </span>
      <button
        onClick={() => setLineZoom((z) => Math.min(z + 12, 120))}
        disabled={lineZoom >= 120}
        className="flex h-7 w-7 items-center justify-center rounded border border-outline-variant/30 text-muted-foreground hover:bg-surface-container-low disabled:opacity-30 disabled:cursor-not-allowed"
      >+</button>
    </div>
  );

  return (
    <ChartCard
      title={active.title}
      subtitle={periodSubtitle}
      action={
        <div className="flex items-center gap-2">
          {zoomControls}
          {segmented}
        </div>
      }
    >
      {dim === 'bt' && (
        btStat.length === 0 ? <EmptyState /> : (
          <div style={{ maxWidth: 600 }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={btStat} margin={{ left: -20 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="#0000000d" />
                <XAxis dataKey="model" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: number) => [`${value}건`]} />
                <Bar dataKey="count" fill={BAR_COLOR} radius={[6, 6, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )
      )}

      {dim === 'mtype' && (
        typeStat.length === 0 ? <EmptyState /> : (
          <div style={{ maxWidth: 600 }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={typeStat} margin={{ left: -20 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="#0000000d" />
                <XAxis dataKey="type" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: number) => [`${value}건`]} />
                <Bar dataKey="count" fill={BAR_COLOR} radius={[6, 6, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )
      )}

      {dim === 'customer' && (
        customers.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={Math.max(260, customers.length * 44)}>
            <BarChart data={customers} layout="vertical" margin={{ left: 20, right: 10 }}>
              <CartesianGrid horizontal={false} stroke="#0000000d" />
              <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="customer" tick={{ fontSize: 12 }} width={100} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value: number) => [`${value}건`]} />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 6, 6, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        )
      )}

      {dim === 'country' && (
        countries.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={Math.max(200, countries.length * 44)}>
            <BarChart data={countries} layout="vertical" margin={{ left: 20, right: 10 }}>
              <CartesianGrid horizontal={false} stroke="#0000000d" />
              <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="country" tick={{ fontSize: 12 }} width={60} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value: number) => [`${value}건`]} />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 6, 6, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        )
      )}

      {dim === 'line' && (
        lineData.length === 0 ? <EmptyState message="라인 데이터가 없습니다." /> : (
          <div
            ref={lineScrollRef}
            className="overflow-x-auto cursor-grab active:cursor-grabbing select-none"
            onMouseDown={(e) => {
              const el = lineScrollRef.current; if (!el) return;
              panRef.current = { down: true, startX: e.clientX, startScroll: el.scrollLeft };
            }}
            onMouseMove={(e) => {
              if (!panRef.current.down) return;
              const el = lineScrollRef.current; if (!el) return;
              el.scrollLeft = panRef.current.startScroll - (e.clientX - panRef.current.startX);
            }}
            onMouseUp={() => { panRef.current.down = false; }}
            onMouseLeave={() => { panRef.current.down = false; }}
          >
            <div style={{ width: Math.max(lineData.length * lineZoom, 600) }}>
              <ResponsiveContainer width="100%" height={lineZoom < 36 ? 380 : lineZoom < 48 ? 360 : 340}>
                <BarChart data={lineData} margin={{ left: -20, right: 10, bottom: 20 }}>
                  <CartesianGrid vertical={false} stroke="#0000000d" />
                  <XAxis
                    dataKey="line"
                    tick={{ fontSize: 11, angle: lineZoom < 36 ? -70 : lineZoom < 48 ? -55 : -40, textAnchor: 'end' } as object}
                    interval={0}
                    height={lineZoom < 36 ? 120 : lineZoom < 48 ? 100 : 80}
                  />
                  <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value: number, name: string) => [`${value}건`, name]} />
                  <Bar dataKey="problem" name="문제/불량 대응" stackId="a" fill="#ef4444" />
                  <Bar dataKey="others" name="기타" stackId="a" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )
      )}
    </ChartCard>
  );
}
