'use client';

import { ChartCard, EmptyState } from './chart-card';

export interface HeatmapData {
  months: string[];
  customers: { customer: string; cells: Record<string, number>; total: number }[];
  max: number;
}

function cellStyle(count: number, max: number) {
  if (count === 0 || max === 0) return undefined;
  const intensity = 0.15 + 0.85 * (count / max);
  return {
    backgroundColor: `rgba(59, 130, 246, ${intensity})`,
    color: intensity > 0.55 ? '#ffffff' : undefined,
  };
}

// 고객사(행) × 월(열) 미팅 건수 히트맵 — 색 진하기 = 건수
export function CustomerHeatmapTab({
  data,
  periodSubtitle,
}: {
  data: HeatmapData;
  periodSubtitle?: string;
}) {
  const { months, customers, max } = data;

  return (
    <ChartCard title="고객사 × 월 미팅 히트맵" subtitle={periodSubtitle}>
      {customers.length === 0 ? <EmptyState /> : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0.5 text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 bg-card px-2 py-1.5 text-left font-medium text-muted-foreground min-w-28">
                  고객사
                </th>
                {months.map((month) => (
                  <th key={month} className="px-1 py-1.5 font-medium text-muted-foreground whitespace-nowrap">
                    {month}
                  </th>
                ))}
                <th className="px-2 py-1.5 font-medium text-muted-foreground">합계</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((row) => (
                <tr key={row.customer}>
                  <td className="sticky left-0 bg-card px-2 py-1 font-medium text-foreground whitespace-nowrap">
                    {row.customer}
                  </td>
                  {months.map((month) => {
                    const count = row.cells[month] ?? 0;
                    return (
                      <td
                        key={month}
                        title={`${row.customer} · ${month} · ${count}건`}
                        style={cellStyle(count, max)}
                        className="rounded px-1 py-1.5 text-center tabular-nums min-w-12"
                      >
                        {count > 0 ? count : ''}
                      </td>
                    );
                  })}
                  <td className="px-2 py-1 text-center font-semibold tabular-nums text-foreground">
                    {row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground" data-capture-hide="true">
            <span>적음</span>
            {[0.15, 0.35, 0.55, 0.75, 1].map((a) => (
              <span
                key={a}
                className="h-3 w-6 rounded-sm"
                style={{ backgroundColor: `rgba(59, 130, 246, ${a})` }}
              />
            ))}
            <span>많음 (최대 {max}건)</span>
          </div>
        </div>
      )}
    </ChartCard>
  );
}
