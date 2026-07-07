'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { cn } from '@/lib/utils';
import { useOrders } from '../hooks/use-rework-queries';
import { useGlobalFilterParams } from '../hooks/use-global-filters';
import { monthToDateFrom, monthToDateTo } from '../lib/date';

// Raw Data: 필터 반영된 maint order 목록 (서버 페이지네이션).

const PAGE_SIZE = 50;

const PRIORITY_LABEL: Record<string, string> = {
  '5': 'Normal',
  '6': '1st RW',
  '7': '2nd RW',
  '8': '3rd RW',
};

export function RawDataTab() {
  const [page, setPage] = useState(0);
  const [reworkOnly, setReworkOnly] = useState(true);
  const { filters, dateFromMonth, dateToMonth } = useGlobalFilterParams();

  const filterKey = JSON.stringify([filters, dateFromMonth, dateToMonth]);
  useEffect(() => {
    setPage(0); // 필터가 바뀌면 첫 페이지로
  }, [filterKey]);

  const { data, isLoading } = useOrders({
    page,
    pageSize: PAGE_SIZE,
    reworkOnly,
    filters,
    dateFrom: monthToDateFrom(dateFromMonth),
    dateTo: monthToDateTo(dateToMonth),
  });

  const total = data?.total ?? 0;
  const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  return (
    <SectionCard className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">
            Maint Orders — Raw Data
          </h3>
          <p className="text-[0.7rem] text-muted-foreground">
            {total.toLocaleString()} orders (ZCS1) · 최신순
          </p>
        </div>
        <button
          onClick={() => { setReworkOnly((v) => !v); setPage(0); }}
          className={cn(
            'rounded-full border px-3 py-1.5 text-[0.72rem] font-medium transition-colors',
            reworkOnly
              ? 'border-primary/30 bg-primary-fixed text-primary'
              : 'border-outline-variant/40 bg-surface-container-low text-muted-foreground hover:text-foreground',
          )}
        >
          Rework only
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[0.75rem]">
          <thead>
            <tr className="border-b border-outline-variant/30 text-left text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="px-2 py-2">Order</th>
              <th className="px-2 py-2">Date</th>
              <th className="px-2 py-2">Priority</th>
              <th className="px-2 py-2">Country</th>
              <th className="px-2 py-2">Line</th>
              <th className="px-2 py-2">Model</th>
              <th className="px-2 py-2">Equipment</th>
              <th className="px-2 py-2">Module</th>
              <th className="px-2 py-2">Defect</th>
              <th className="px-2 py-2">Cause</th>
              <th className="px-2 py-2 text-right">Work Min</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={11} className="px-2 py-8 text-center text-muted-foreground">
                  데이터 로딩 중…
                </td>
              </tr>
            )}
            {(data?.rows ?? []).map((r) => (
              <tr key={r.orderNo} className="border-b border-outline-variant/15 hover:bg-surface-container-low/40">
                <td className="px-2 py-1.5 font-medium text-foreground">{r.orderNo}</td>
                <td className="px-2 py-1.5 tabular-nums">{r.workStartDate ?? '—'}</td>
                <td className="px-2 py-1.5">
                  <span className={cn(
                    'rounded-full px-2 py-0.5 text-[0.65rem] font-semibold',
                    r.priorityCode === '5' && 'bg-surface-container-low text-muted-foreground',
                    r.priorityCode === '6' && 'bg-primary-fixed text-primary',
                    r.priorityCode === '7' && 'bg-primary/15 text-primary',
                    r.priorityCode === '8' && 'bg-red-100 text-red-600',
                  )}>
                    {PRIORITY_LABEL[r.priorityCode ?? ''] ?? r.priorityCode ?? '—'}
                  </span>
                </td>
                <td className="px-2 py-1.5">{r.countryCode ?? '—'}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{r.customerLineCode ?? '—'}</td>
                <td className="px-2 py-1.5">{r.modelCode ?? '—'}</td>
                <td className="px-2 py-1.5">{r.equipNo ?? '—'}</td>
                <td className="px-2 py-1.5">{r.module ?? '—'}</td>
                <td className="px-2 py-1.5" title={r.defectText ?? undefined}>{r.defectCode ?? '—'}</td>
                <td className="px-2 py-1.5" title={r.causeText ?? undefined}>{r.causeCode ?? '—'}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {r.totalWorkingTimeMin?.toLocaleString() ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2 text-[0.72rem] text-muted-foreground">
        <span className="tabular-nums">
          {page + 1} / {maxPage + 1}
        </span>
        <button
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-outline-variant/40 transition-colors hover:bg-surface-container-low disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
          disabled={page >= maxPage}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-outline-variant/40 transition-colors hover:bg-surface-container-low disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </SectionCard>
  );
}
