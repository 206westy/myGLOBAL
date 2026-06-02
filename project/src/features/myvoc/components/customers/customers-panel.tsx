'use client';

import { useState, useMemo } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useMeetings } from '../../hooks/use-meetings';
import { useBusinessTypes } from '../../hooks/use-lookups';
import type { VocMeeting } from '../../lib/types';

interface CustomerRow {
  customerCode: string;
  customerName: string;
  lines: string[];
  count: number;
}

function buildCustomerRows(meetings: VocMeeting[], btCode: string): CustomerRow[] {
  const filtered = btCode
    ? meetings.filter((m) => m.business_type_code === btCode)
    : meetings;

  const map: Record<string, { name: string; lines: Set<string>; count: number }> = {};
  for (const m of filtered) {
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
  const { data: businessTypes = [] } = useBusinessTypes();

  const [activeBT, setActiveBT] = useState<string>('');

  // 탭: 전체 + 각 BT
  const tabs = useMemo(
    () => [
      { code: '', name: '전체' },
      ...businessTypes.map((bt) => ({ code: bt.code, name: bt.name })),
    ],
    [businessTypes],
  );

  const rows = useMemo(
    () => buildCustomerRows(meetings, activeBT),
    [meetings, activeBT],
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

      {/* BT 탭 */}
      {businessTypes.length > 0 && (
        <Tabs value={activeBT} onValueChange={setActiveBT}>
          <TabsList className="flex-wrap h-auto gap-1 p-1">
            {tabs.map((t) => (
              <TabsTrigger key={t.code} value={t.code} className="text-xs">
                {t.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {/* 고객사 테이블 */}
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
