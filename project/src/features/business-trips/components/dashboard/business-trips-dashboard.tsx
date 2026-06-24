'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plane, Activity, CheckCircle2, CalendarClock } from 'lucide-react';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { fetchBusinessTrips } from '../../api';
import {
  countByStatus,
  toMs,
  yearRangeMs,
} from '../../lib/gantt-utils';
import type { BusinessTrip } from '../../lib/types';
import { BusinessTripsGantt } from './business-trips-gantt';

export function BusinessTripsDashboard() {
  const thisYear = new Date().getUTCFullYear();
  const [yearFrom, setYearFrom] = useState(thisYear - 1);
  const [yearTo, setYearTo] = useState(thisYear + 1);

  const { data: trips = [], isLoading, error } = useQuery({
    queryKey: ['business-trips'],
    queryFn: fetchBusinessTrips,
  });

  // 사용 가능한 연도 범위 — 데이터의 min/max ± 약간 여유
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (let y = thisYear - 5; y <= thisYear + 5; y += 1) years.add(y);
    for (const t of trips) {
      years.add(Number(t.start_date.slice(0, 4)));
      years.add(Number(t.end_date.slice(0, 4)));
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [trips, thisYear]);

  // 연도 범위 내 트립만 KPI/간트 대상
  const tripsInRange = useMemo(() => {
    const range = yearRangeMs(yearFrom, yearTo);
    return trips.filter((t) => {
      const s = toMs(t.start_date);
      const e = toMs(t.end_date);
      return e >= range.start && s <= range.end;
    });
  }, [trips, yearFrom, yearTo]);

  const stats = useMemo(() => countByStatus(tripsInRange), [tripsInRange]);
  const totalEngineers = useMemo(
    () => new Set(tripsInRange.map((t) => t.name_snapshot)).size,
    [tripsInRange],
  );

  return (
    <div className="space-y-5 p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plane className="h-5 w-5 text-sky-500" />
            <h1 className="font-headline text-2xl font-bold tracking-tight">
              Business Trips
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Gantt timeline of all business trips. Filter by year range.
          </p>
        </div>

        <YearRangeSelector
          yearFrom={yearFrom}
          yearTo={yearTo}
          onChange={(from, to) => {
            setYearFrom(from);
            setYearTo(to);
          }}
          availableYears={availableYears}
        />
      </header>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard
          icon={Plane}
          label="Engineers"
          value={totalEngineers}
          accent="text-sky-600"
        />
        <KpiCard
          icon={Activity}
          label="Currently On"
          value={stats.current}
          accent="text-emerald-600"
        />
        <KpiCard
          icon={CheckCircle2}
          label="Completed"
          value={stats.completed}
          accent="text-muted-foreground"
        />
        <KpiCard
          icon={CalendarClock}
          label="Upcoming"
          value={stats.upcoming}
          accent="text-amber-600"
        />
      </div>

      {/* Gantt */}
      <SectionCard title="Timeline" className="overflow-hidden">
        <div className="px-6 pb-6">
          {isLoading ? (
            <div className="rounded-xl border border-outline-variant/30 bg-card p-10 text-center text-sm text-muted-foreground">
              Loading...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
              {error instanceof Error ? error.message : 'Failed to load trips'}
            </div>
          ) : (
            <BusinessTripsGantt
              trips={tripsInRange}
              yearFrom={yearFrom}
              yearTo={yearTo}
            />
          )}
        </div>
      </SectionCard>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────

function KpiCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <SectionCard className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className={`mt-1 font-headline text-2xl font-bold ${accent}`}>
            {value}
          </p>
        </div>
        <Icon className={`h-7 w-7 ${accent} opacity-70`} />
      </div>
    </SectionCard>
  );
}

function YearRangeSelector({
  yearFrom,
  yearTo,
  onChange,
  availableYears,
}: {
  yearFrom: number;
  yearTo: number;
  onChange: (from: number, to: number) => void;
  availableYears: number[];
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-outline-variant/30 bg-card px-3 py-2 text-xs">
      <span className="text-muted-foreground">Range</span>
      <Select
        value={String(yearFrom)}
        onValueChange={(v) => {
          const from = Number(v);
          onChange(from, Math.max(yearTo, from));
        }}
      >
        <SelectTrigger className="h-7 w-[80px] text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availableYears.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-muted-foreground">~</span>
      <Select
        value={String(yearTo)}
        onValueChange={(v) => {
          const to = Number(v);
          onChange(Math.min(yearFrom, to), to);
        }}
      >
        <SelectTrigger className="h-7 w-[80px] text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {availableYears.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

// 명시적으로 사용되지 않은 import 경고 방지 (BusinessTrip 은 타입만)
export type { BusinessTrip };
