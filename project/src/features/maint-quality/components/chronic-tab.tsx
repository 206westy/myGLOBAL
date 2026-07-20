'use client';

import { SectionCard } from '@/features/dashboard/components/shared/section-card';
import { cn } from '@/lib/utils';
import { useChronicEquipment } from '../hooks/use-rework-queries';
import { useGlobalFilterParams } from '../hooks/use-global-filters';
import { monthToDateFrom, monthToDateTo } from '../lib/date';
import { DEGREE_COLORS } from '../constants/indices';

// Chronic Equipment: 반복 리워크 설비 랭킹.
// 차수 깊이(2nd/3rd 비중)가 클수록 "고치지 못한 수리"가 반복되는 만성 설비.

export function ChronicTab() {
  const { filters, dateFromMonth, dateToMonth } = useGlobalFilterParams();
  const { data: rows, isLoading } = useChronicEquipment({
    limit: 30,
    filters,
    dateFrom: monthToDateFrom(dateFromMonth),
    dateTo: monthToDateTo(dateToMonth),
  });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        데이터 로딩 중…
      </div>
    );
  }

  const maxRework = Math.max(1, ...(rows ?? []).map((r) => r.reworkCnt));

  return (
    <SectionCard className="p-5">
      <div className="mb-3">
        <h3 className="font-headline text-sm font-semibold tracking-tight text-foreground">
          Chronic Rework Equipment — Top 30
        </h3>
        <p className="text-[0.7rem] text-muted-foreground">
          리워크 반복 상위 설비. Degree 바의 진한 색(2nd/3rd) 비중이 클수록 에스컬레이션이 심각.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[0.78rem]">
          <thead>
            <tr className="border-b border-outline-variant/30 text-left text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="px-2 py-2">#</th>
              <th className="px-2 py-2">Equipment</th>
              <th className="px-2 py-2">Model</th>
              <th className="px-2 py-2">Country</th>
              <th className="px-2 py-2">Customer Line</th>
              <th className="px-2 py-2 text-right">Orders</th>
              <th className="px-2 py-2 text-right">Reworks</th>
              <th className="px-2 py-2 text-right">Rate</th>
              <th className="px-2 py-2">Degree (1st/2nd/3rd)</th>
              <th className="px-2 py-2 text-right">Rework Hours</th>
              <th className="px-2 py-2">Last Rework</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r, i) => {
              const rate = r.orderCnt > 0 ? (r.reworkCnt / r.orderCnt) * 100 : 0;
              return (
                <tr key={r.equipNo} className="border-b border-outline-variant/15 hover:bg-surface-container-low/40">
                  <td className="px-2 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
                  <td className="px-2 py-2 font-medium text-foreground">{r.equipNo}</td>
                  <td className="px-2 py-2">{r.modelCode ?? '—'}</td>
                  <td className="px-2 py-2">{r.countryCode ?? '—'}</td>
                  <td className="px-2 py-2 text-muted-foreground">{r.customerLineCode ?? '—'}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{r.orderCnt.toLocaleString()}</td>
                  <td className="px-2 py-2 text-right font-semibold tabular-nums text-primary">
                    {r.reworkCnt.toLocaleString()}
                  </td>
                  <td className={cn(
                    'px-2 py-2 text-right tabular-nums',
                    rate >= 20 ? 'font-semibold text-red-500' : 'text-foreground',
                  )}>
                    {rate.toFixed(1)}%
                  </td>
                  <td className="px-2 py-2">
                    <DegreeBar
                      counts={[r.rework1stCnt, r.rework2ndCnt, r.rework3rdCnt]}
                      total={r.reworkCnt}
                      width={(r.reworkCnt / maxRework) * 100}
                    />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {Math.round(r.reworkWorkMinSum / 60).toLocaleString()}h
                  </td>
                  <td className="px-2 py-2 tabular-nums text-muted-foreground">
                    {r.lastReworkDate ?? '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

function DegreeBar({ counts, total, width }: { counts: number[]; total: number; width: number }) {
  if (total === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex h-3 min-w-[80px] items-center gap-px" style={{ width: `${Math.max(20, width)}%` }}>
      {counts.map((c, i) =>
        c > 0 ? (
          <div
            key={i}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${(c / total) * 100}%`, backgroundColor: DEGREE_COLORS[i] }}
            title={`${i + 1}${['st', 'nd', 'rd'][i]}: ${c}`}
          />
        ) : null,
      )}
    </div>
  );
}
