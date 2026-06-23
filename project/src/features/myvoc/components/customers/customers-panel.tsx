'use client';

import { useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useMeetings } from '../../hooks/use-meetings';
import { useVocFilterStore } from '../../hooks/use-voc-filter-store';
import { filterMeetings, DEFAULT_FILTER } from '../../lib/filters';
import { VocFilterBar } from '../shared/voc-filter-bar';
import type { VocMeeting } from '../../lib/types';

interface CustomerRow {
  customerCode: string;
  customerName: string;
  lines: string[];
  count: number;
}

function buildCustomerRows(meetings: VocMeeting[]): CustomerRow[] {
  const map: Record<string, { name: string; lines: Set<string>; count: number }> = {};
  for (const m of meetings) {
    const key = m.customer_code ?? m.customer_name ?? '미분류';
    if (!map[key]) {
      map[key] = {
        name: m.customer_name ?? m.customer_code ?? '미분류',
        lines: new Set(),
        count: 0,
      };
    }
    map[key].count++;
    if (m.customer_line_name ?? m.customer_line_code) {
      map[key].lines.add(m.customer_line_name ?? m.customer_line_code ?? '');
    }
  }

  return Object.entries(map)
    .map(([code, v]) => ({
      customerCode: code,
      customerName: v.name,
      lines: Array.from(v.lines).sort(),
      count: v.count,
    }))
    .sort((a, b) => b.count - a.count);
}

export function CustomersPanel() {
  const { data: meetings = [], isLoading } = useMeetings();
  const { countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes } = useVocFilterStore();

  const filter = useMemo(
    () => ({ ...DEFAULT_FILTER, countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes }),
    [countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes],
  );

  const rows = useMemo(
    () => buildCustomerRows(filterMeetings(meetings, filter)),
    [meetings, filter],
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        로딩 중...
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <header>
        <h1 className="font-headline text-2xl font-bold text-foreground">Customers</h1>
        <p className="text-sm text-muted-foreground mt-0.5">고객사별 미팅 현황</p>
      </header>

      <VocFilterBar />

      <div className="rounded-xl border border-outline-variant/30 bg-card shadow-sm overflow-hidden">
        {rows.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            데이터가 없습니다.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>고객사</TableHead>
                  <TableHead>라인</TableHead>
                  <TableHead className="text-right">미팅 수</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.customerCode}>
                    <TableCell className="font-medium">{row.customerName}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {row.lines.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {row.lines.map((l) => (
                            <span
                              key={l}
                              className="rounded-full bg-muted px-2 py-0.5 text-xs"
                            >
                              {l}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {row.count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
