'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Pencil, Eraser, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { fetchHolidayCalendar } from '../api';
import type { Holiday, HolidayOverride } from '../lib/types';
import { HolidayOverrideDialog } from './holiday-override-dialog';

interface Props {
  countryCode: string;
  countryName: string;
}

function startOfMonth(year: number, month: number): Date {
  return new Date(year, month - 1, 1);
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function buildCalendarGrid(year: number, month: number): (string | null)[] {
  const first = startOfMonth(year, month);
  const offset = first.getDay(); // 0 = Sun
  const total = daysInMonth(year, month);
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let d = 1; d <= total; d += 1) {
    const m = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${m}-${dd}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function HolidayCalendar({ countryCode, countryName }: Props) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOverride, setEditingOverride] = useState<HolidayOverride | null>(null);
  const [baselineForEdit, setBaselineForEdit] = useState<Holiday | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['holiday-calendar', countryCode, year],
    queryFn: () => fetchHolidayCalendar(countryCode, year),
    enabled: !!countryCode,
  });

  const grid = useMemo(() => buildCalendarGrid(year, month), [year, month]);

  const byDate = useMemo(() => {
    const m = new Map<string, Holiday>();
    for (const h of data?.holidays ?? []) m.set(h.date, h);
    return m;
  }, [data]);

  const overrideById = useMemo(() => {
    const m = new Map<string, HolidayOverride>();
    for (const o of data?.overrides ?? []) m.set(o.id, o);
    return m;
  }, [data]);

  const monthlyHolidays = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, '0')}-`;
    return (data?.holidays ?? []).filter((h) => h.date.startsWith(prefix));
  }, [data, year, month]);

  const googleSyncMissing =
    !!data && data.google_imports.length === 0 && data.overrides.length === 0;

  const stepMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setMonth(m);
    setYear(y);
  };

  const openAddNew = () => {
    setEditingOverride(null);
    setBaselineForEdit(null);
    setDialogOpen(true);
  };

  const openForDay = (date: string) => {
    const h = byDate.get(date);
    if (h?.override_id) {
      const o = overrideById.get(h.override_id);
      setEditingOverride(o ?? null);
      setBaselineForEdit(null);
    } else if (h) {
      setEditingOverride(null);
      setBaselineForEdit(h);
    } else {
      setEditingOverride(null);
      setBaselineForEdit({
        country_code: countryCode,
        region_code: null,
        date,
        name: '',
        type: 'public',
        source: 'manual',
      });
    }
    setDialogOpen(true);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">
            {countryName} <span className="text-muted-foreground">({countryCode})</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => stepMonth(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-[7rem] text-center font-medium tabular-nums">
            {year}년 {String(month).padStart(2, '0')}월
          </div>
          <Button variant="outline" size="sm" onClick={() => stepMonth(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setYear(today.getFullYear());
              setMonth(today.getMonth() + 1);
            }}
          >
            오늘
          </Button>
          <Button size="sm" onClick={openAddNew}>
            <Plus className="mr-1 h-4 w-4" /> 오버라이드 추가
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div className="rounded-xl border border-outline-variant/30 bg-card p-10 text-center text-sm text-muted-foreground">
          불러오는 중...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {error instanceof Error ? error.message : '조회 실패'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
          <div className="rounded-xl border border-outline-variant/30 bg-card p-3">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
              {WEEKDAYS.map((w, i) => (
                <div
                  key={w}
                  className={cn(
                    'py-2',
                    i === 0 && 'text-destructive',
                    i === 6 && 'text-primary',
                  )}
                >
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {grid.map((date, idx) => {
                if (!date) return <div key={idx} className="aspect-square" />;
                const h = byDate.get(date);
                const day = Number(date.slice(-2));
                const dow = (idx % 7);
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => openForDay(date)}
                    className={cn(
                      'group relative aspect-square rounded-md border border-transparent p-1 text-left transition-colors',
                      'hover:border-outline-variant hover:bg-accent/40',
                      h?.source === 'manual' && 'bg-amber-50 dark:bg-amber-900/20',
                      h?.source === 'google' && 'bg-emerald-50 dark:bg-emerald-900/20',
                    )}
                  >
                    <div
                      className={cn(
                        'text-xs font-medium tabular-nums',
                        dow === 0 && 'text-destructive',
                        dow === 6 && 'text-primary',
                      )}
                    >
                      {day}
                    </div>
                    {h && (
                      <div className="mt-1 line-clamp-2 text-[10px] leading-tight text-foreground/80">
                        {h.name}
                      </div>
                    )}
                    {h?.source === 'manual' && (
                      <span className="absolute right-1 top-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                    )}
                    {h?.source === 'google' && (
                      <span className="absolute right-1 top-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 border-t border-outline-variant/30 pt-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded bg-emerald-200" /> Google 임포트
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded bg-amber-200" /> 수동 오버라이드
              </span>
            </div>

            {googleSyncMissing && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300/40 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/30 dark:text-amber-200">
                <Terminal className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Google sync 데이터 없음</p>
                  <p className="mt-1 text-amber-800/80 dark:text-amber-200/80">
                    이 국가({countryCode})에 대한 holiday_google_imports 가 비어있습니다.
                    외부망 PC 에서 sync 스크립트를 실행하고 생성된 SQL 을 Supabase 에 적용하세요.
                  </p>
                  <pre className="mt-2 rounded bg-amber-100/60 px-2 py-1 font-mono text-[10px] dark:bg-amber-900/40">
                    node project/scripts/sync-google-holidays.mjs
                  </pre>
                </div>
              </div>
            )}
          </div>

          <aside className="rounded-xl border border-outline-variant/30 bg-card p-4">
            <h3 className="mb-3 text-sm font-semibold">
              {month}월 휴일 ({monthlyHolidays.length})
            </h3>
            {monthlyHolidays.length === 0 ? (
              <p className="text-sm text-muted-foreground">이번 달은 등록된 휴일이 없습니다.</p>
            ) : (
              <ul className="space-y-2">
                {monthlyHolidays.map((h) => (
                  <li
                    key={`${h.date}-${h.name}`}
                    className="cursor-pointer rounded-md border border-outline-variant/30 px-3 py-2 hover:bg-accent/40"
                    onClick={() => openForDay(h.date)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium tabular-nums">{h.date}</span>
                      <Badge
                        variant="default"
                        className={cn(
                          'text-[10px]',
                          h.source === 'google' && 'bg-emerald-600 hover:bg-emerald-600',
                        )}
                      >
                        {h.source === 'manual' ? (
                          <>
                            <Pencil className="mr-1 h-3 w-3" /> override
                          </>
                        ) : (
                          'google'
                        )}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-foreground/80">{h.name}</div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {h.type}
                      {h.reason ? ` · ${h.reason}` : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {data && data.overrides.length > 0 && (
              <div className="mt-4 border-t border-outline-variant/30 pt-3">
                <h4 className="mb-2 text-xs font-semibold text-muted-foreground">
                  연중 모든 오버라이드 ({data.overrides.length})
                </h4>
                <ul className="space-y-1">
                  {data.overrides.map((o) => (
                    <li
                      key={o.id}
                      className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent/40"
                    >
                      <span className="font-mono tabular-nums">{o.date}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {o.action === 'remove' ? (
                          <Eraser className="mr-1 h-3 w-3" />
                        ) : null}
                        {o.action}
                      </Badge>
                      <span className="flex-1 truncate">{o.name}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => {
                          setEditingOverride(o);
                          setBaselineForEdit(null);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}

      <HolidayOverrideDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        countryCode={countryCode}
        year={year}
        baseline={baselineForEdit}
        initial={editingOverride}
      />
    </div>
  );
}
