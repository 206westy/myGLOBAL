'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { cn } from '@/lib/utils';
import { useReworkContribution, useFilterOptions } from '../hooks/use-rework-queries';
import { useGlobalFilterParams } from '../hooks/use-global-filters';
import { useComparePeriod, derivePeriods } from '../hooks/use-compare-period';
import { buildContribRows, formatDelta } from '../lib/contribution';
import { CONTRIBUTION_LEVELS } from '../lib/types';
import { ContributionWaterfall } from './contribution-waterfall';
import { ContributionPareto } from './contribution-pareto';

// Breakdown: two-period Δ attributed across Country → Branch → Model → Defect (Waterfall + Pareto).
// Decomposition math lives in the DB RPC (get_maint_rework_contribution); this owns drill state + view.
// Compare period (anchor month + window length) is driven by the shared top filter bar.

export function DetailTab() {
  const { filters } = useGlobalFilterParams();
  const { anchor, months } = useComparePeriod();
  const { p0, p1 } = useMemo(() => derivePeriods(anchor, months), [anchor, months]);

  const [path, setPath] = useState<string[]>([]);

  // Reset the drill path whenever the compared window changes (PRD §5.2).
  useEffect(() => {
    setPath([]);
  }, [anchor, months]);

  const childDim = CONTRIBUTION_LEVELS[path.length]?.dim ?? 'defect_code';

  const { data: nodes, isLoading, isError } = useReworkContribution({
    path,
    filters,
    p0From: p0.from,
    p0To: p0.to,
    p1From: p1.from,
    p1To: p1.to,
  });
  const { data: options } = useFilterOptions({ filters, dateFrom: null, dateTo: null });

  const names = useMemo(
    () => new Map((options?.[childDim] ?? []).map((o) => [o.code, o.name ?? o.code])),
    [options, childDim],
  );

  const rows = useMemo(() => (nodes ? buildContribRows(nodes, names) : []), [nodes, names]);

  const total = useMemo(() => +rows.reduce((s, r) => s + r.delta, 0).toFixed(2), [rows]);
  const grossAbs = useMemo(() => rows.reduce((s, r) => s + Math.abs(r.delta), 0), [rows]);
  // Offsetting flag: small net Δ but large internal movement (§7).
  const isOffsetting = grossAbs > 0.2 && Math.abs(total) < grossAbs * 0.3;

  // Breadcrumb labels — resolve each path segment's code via its dimension lookup.
  const crumbs = useMemo(
    () =>
      path.map((code, i) => {
        const dim = CONTRIBUTION_LEVELS[i].dim;
        const name = options?.[dim]?.find((o) => o.code === code)?.name;
        return { label: name ?? code, level: i };
      }),
    [path, options],
  );

  const resetPath = () => setPath([]);
  const sliceTo = (level: number) => setPath((p) => p.slice(0, level + 1));
  const drill = (code: string) => setPath((p) => [...p, code]);

  const windowLabel = (w: { from: string; to: string }) =>
    w.from === w.to ? w.from : `${w.from} – ${w.to}`;

  return (
    <div className="space-y-4">
      {/* Header: title + net Δ + compared windows */}
      <SectionCard className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">
                Rework Δ Attribution
              </h3>
              {isOffsetting && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[0.66rem] font-semibold text-amber-600">
                  <TriangleAlert className="h-3 w-3" /> Offsetting
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[0.7rem] text-muted-foreground">
              Click a bar to drill down: Country → Branch → Model → Defect
            </p>
            <p className="mt-1 text-[0.66rem] tabular-nums text-muted-foreground/80">
              P1 {windowLabel(p1)} <span className="opacity-60">vs</span> P0 {windowLabel(p0)}
            </p>
          </div>
          <div className="text-right">
            <div className="text-[0.6rem] font-semibold uppercase tracking-wider text-muted-foreground">
              Net Δ
            </div>
            <div
              className={cn(
                'font-headline text-lg font-bold tabular-nums',
                total > 0 ? 'text-red-500' : total < 0 ? 'text-emerald-500' : 'text-foreground',
              )}
            >
              {formatDelta(total)}
            </div>
          </div>
        </div>

        {/* Breadcrumb */}
        <div className="mt-3 flex flex-wrap items-center gap-1 text-[0.72rem]">
          <button
            onClick={resetPath}
            className={cn(
              'rounded-md px-2 py-1 font-medium transition-colors',
              path.length === 0
                ? 'bg-surface-container-low text-foreground'
                : 'text-muted-foreground hover:bg-surface-container-low/60 hover:text-foreground',
            )}
          >
            All
          </button>
          {crumbs.map((c) => (
            <div key={c.level} className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
              <button
                onClick={() => sliceTo(c.level)}
                className={cn(
                  'rounded-md px-2 py-1 font-medium transition-colors',
                  c.level === path.length - 1
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-surface-container-low/60 hover:text-foreground',
                )}
              >
                {c.label}
              </button>
            </div>
          ))}
          <span className="ml-1 text-[0.66rem] text-muted-foreground/70">
            · {CONTRIBUTION_LEVELS[path.length]?.label ?? 'Defect'} level
          </span>
        </div>
      </SectionCard>

      {/* Body */}
      {isError ? (
        <SectionCard className="flex h-[360px] items-center justify-center p-5 text-sm text-muted-foreground">
          Failed to load attribution data
        </SectionCard>
      ) : isLoading ? (
        <SectionCard className="flex h-[360px] items-center justify-center p-5 text-sm text-muted-foreground">
          Loading…
        </SectionCard>
      ) : rows.length === 0 ? (
        <SectionCard className="flex h-[360px] items-center justify-center p-5 text-sm text-muted-foreground">
          No change between the two periods — adjust the compare range
        </SectionCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <SectionCard className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="font-headline text-sm font-semibold tracking-tight text-foreground">
                Waterfall — Contribution
              </h4>
              <Legend />
            </div>
            <ContributionWaterfall rows={rows} onDrill={drill} />
          </SectionCard>

          <SectionCard className="p-5">
            <div className="mb-2">
              <h4 className="font-headline text-sm font-semibold tracking-tight text-foreground">
                Pareto — Worsening Priority
              </h4>
              <p className="text-[0.7rem] text-muted-foreground">Items left of the 80% line are the priority</p>
            </div>
            <ContributionPareto rows={rows} />
          </SectionCard>
        </div>
      )}
    </div>
  );
}

function Legend() {
  const items = [
    { c: '#EF4444', t: 'Worse (+)' },
    { c: '#10B981', t: 'Better (−)' },
    { c: '#5F3ADD', t: 'Total' },
  ];
  return (
    <div className="flex items-center gap-3">
      {items.map((i) => (
        <span key={i.t} className="flex items-center gap-1 text-[0.66rem] text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: i.c }} />
          {i.t}
        </span>
      ))}
    </div>
  );
}
