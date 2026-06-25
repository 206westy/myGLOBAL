'use client';

import { useState, useMemo, useRef, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMeetings } from '../../hooks/use-meetings';
import {
  filterMeetings,
  aggSummary,
  aggByBusinessType,
  aggByMonthly,
  aggByCustomer,
  aggByCountry,
  aggByMeetingType,
  aggByLine,
  aggFollowupRate,
  aggByMonthlyStatus,
  DEFAULT_FILTER,
  dateRangeOf,
} from '../../lib/filters';
import { useVocFilterStore } from '../../hooks/use-voc-filter-store';
import { VocFilterBar } from '../shared/voc-filter-bar';
import { StatCard } from '../overview/stat-card';
import type { VocMeeting } from '../../lib/types';

const BAR_COLOR = '#3B82F6';
const A_COLOR = '#818cf8';

type ChartKey =
  | 'bt'
  | 'type'
  | 'monthly'
  | 'customer'
  | 'country'
  | 'pending'
  | 'mtype'
  | 'monthlyStatus'
  | 'followupRate'
  | 'line';

const CHART_TABS: { key: ChartKey; label: string }[] = [
  { key: 'bt',            label: 'BT별' },
  { key: 'type',          label: 'Type별' },
  { key: 'monthly',       label: '월별 추이' },
  { key: 'customer',      label: '고객사별' },
  { key: 'country',       label: '국가별' },
  { key: 'pending',       label: '미결 현황' },
  { key: 'mtype',         label: '미팅 종류 분포' },
  { key: 'monthlyStatus', label: '월별 예정 vs 완료' },
  { key: 'followupRate',  label: '후속 발생률' },
  { key: 'line',          label: '라인별 분포' },
];

function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  const capture = useCallback(async () => {
    if (!cardRef.current) return;
    try {
      const { toPng } = await import('html-to-image');
      const url = await toPng(cardRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        filter: (node) =>
          !(node instanceof HTMLElement && node.dataset.captureHide === 'true'),
      });
      const a = document.createElement('a');
      a.download = `${title.split('—')[0].trim().replace(/[\\/:*?"<>|]/g, '')}.png`;
      a.href = url;
      a.click();
    } catch (e) {
      console.error('캡처 실패', e);
    }
  }, [title]);

  return (
    <div ref={cardRef} className="rounded-xl border border-outline-variant/30 bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-baseline gap-2 min-w-0">
          <h3 className="text-sm font-semibold text-foreground shrink-0">{title}</h3>
          {subtitle && <span className="text-xs text-muted-foreground truncate">{subtitle}</span>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-2" data-capture-hide="true">
          {action}
          <button
            onClick={capture}
            title="PNG로 저장"
            className="flex h-7 w-7 items-center justify-center rounded border border-outline-variant/30 text-muted-foreground hover:bg-surface-container-low hover:text-foreground"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

function EmptyState({ message = '데이터가 없습니다.' }: { message?: string }) {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}

export function AnalyticsPanel() {
  const { data: meetings = [], isLoading } = useMeetings();
  const { countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes, period } = useVocFilterStore();
  const filter = useMemo(
    () => ({ ...DEFAULT_FILTER, countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes, period }),
    [countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes, period],
  );
  const [activeChart, setActiveChart] = useState<ChartKey>('bt');
  const [lineZoom, setLineZoom] = useState(48);
  const lineScrollRef = useRef<HTMLDivElement>(null);
  const panRef = useRef({ down: false, startX: 0, startScroll: 0 });

  const data = useMemo(() => filterMeetings(meetings, filter), [meetings, filter]);

  const sum           = useMemo(() => aggSummary(data), [data]);
  const btStat        = useMemo(() => aggByBusinessType(data), [data]);
  const typeStat      = useMemo(() => aggByMeetingType(data), [data]);
  const monthly       = useMemo(() => aggByMonthly(data), [data]);
  const customers     = useMemo(() => aggByCustomer(data), [data]);
  const countries     = useMemo(() => aggByCountry(data), [data]);
  const monthlyStatus = useMemo(() => aggByMonthlyStatus(data), [data]);
  const followupRate  = useMemo(() => aggFollowupRate(data), [data]);
  const lineData      = useMemo(() => aggByLine(data), [data]);

  const pendingMeetings = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return data
      .filter((m) => m.status === 'Follow-up')
      .map((m) => ({
        ...m,
        daysElapsed: Math.floor(
          (new Date(today).getTime() - new Date(m.meeting_date).getTime()) / (1000 * 60 * 60 * 24),
        ),
      }))
      .sort((a, b) => b.daysElapsed - a.daysElapsed);
  }, [data]);

  const periodSubtitle = (() => {
    if (filter.period === 'all') return undefined;
    const { start, end } = dateRangeOf(filter);
    if (!start && !end) return undefined;
    return `${start ?? ''} ~ ${end ?? ''}`;
  })();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        로딩 중...
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <header>
        <h1 className="font-headline text-2xl font-bold text-foreground">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">미팅 데이터 분석</p>
      </header>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* ── 좌측 필터 사이드바 ── */}
        <aside className="lg:w-56 shrink-0">
          <VocFilterBar vertical />
        </aside>

        {/* ── 우측 콘텐츠 ── */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* 요약 통계 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="전체 미팅"  value={sum.total} />
            <StatCard label="예정"       value={sum.scheduled}        colorClass="text-blue-600" />
            <StatCard label="완료"       value={sum.completed}        colorClass="text-green-600" />
            <StatCard label="완료율"     value={`${sum.completion_rate}%`} colorClass="text-primary" />
          </div>

          {/* 차트 탭 */}
          <Tabs value={activeChart} onValueChange={(v) => setActiveChart(v as ChartKey)}>
            <TabsList className="flex-wrap h-auto gap-1 p-1">
              {CHART_TABS.map((t) => (
                <TabsTrigger key={t.key} value={t.key} className="text-xs">{t.label}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

      {/* BT별 */}
      {activeChart === 'bt' && (
        <ChartCard title="Business Type별 미팅 수" subtitle={periodSubtitle}>
          <div style={{ maxWidth: 600 }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={btStat} margin={{ left: -20 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="#0000000d" />
                <XAxis dataKey="model" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill={BAR_COLOR} radius={[6, 6, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      )}

      {activeChart === 'type' && (
        <ChartCard title="Type별 미팅 수" subtitle={periodSubtitle}>
          <div style={{ maxWidth: 600 }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={typeStat} margin={{ left: -20 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke="#0000000d" />
                <XAxis dataKey="type" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill={BAR_COLOR} radius={[6, 6, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      )}

      {activeChart === 'monthly' && (
        <ChartCard title="월별 미팅 추이" subtitle={periodSubtitle}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={monthly} margin={{ left: -20 }}>
              <CartesianGrid vertical={false} stroke="#0000000d" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke={A_COLOR} strokeWidth={2} dot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {activeChart === 'customer' && (
        <ChartCard title="고객사별 미팅 수" subtitle={periodSubtitle}>
          <ResponsiveContainer width="100%" height={Math.max(260, customers.length * 44)}>
            <BarChart data={customers} layout="vertical" margin={{ left: 20, right: 10 }}>
              <CartesianGrid horizontal={false} stroke="#0000000d" />
              <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="customer" tick={{ fontSize: 12 }} width={100} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 6, 6, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {activeChart === 'country' && (
        <ChartCard title="국가별 미팅 수" subtitle={periodSubtitle}>
          <ResponsiveContainer width="100%" height={Math.max(200, countries.length * 44)}>
            <BarChart data={countries} layout="vertical" margin={{ left: 20, right: 10 }}>
              <CartesianGrid horizontal={false} stroke="#0000000d" />
              <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="country" tick={{ fontSize: 12 }} width={60} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 6, 6, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {activeChart === 'monthlyStatus' && (
        <ChartCard title="월별 예정 vs 완료" subtitle={periodSubtitle}>
          {monthlyStatus.length === 0 ? <EmptyState /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={monthlyStatus} margin={{ left: -20, right: 10 }}>
                <CartesianGrid vertical={false} stroke="#0000000d" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="scheduled" name="예정" fill={A_COLOR} radius={[6, 6, 0, 0]} maxBarSize={24} />
                <Bar dataKey="completed" name="완료" fill="#34d399" radius={[6, 6, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      )}

      {activeChart === 'mtype' && (
        <ChartCard title="미팅 종류 분포" subtitle={periodSubtitle}>
          {typeStat.length === 0 ? <EmptyState /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={typeStat} layout="vertical" margin={{ left: 20, right: 20 }}>
                <CartesianGrid horizontal={false} stroke="#0000000d" />
                <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="type" tick={{ fontSize: 12 }} width={110} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: number) => [`${value}건`]} />
                <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 6, 6, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      )}

      {activeChart === 'followupRate' && (
        <ChartCard title="고객사별 후속 발생률" subtitle={periodSubtitle}>
          {followupRate.length === 0 ? <EmptyState message="후속 미팅 데이터가 없습니다." /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={followupRate} margin={{ left: -20, right: 10, bottom: 10 }}>
                <CartesianGrid vertical={false} stroke="#0000000d" />
                <XAxis dataKey="customer" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: number, _name: string, props: { payload?: { followup: number; total: number } }) =>
                    [`${value}% (후속 ${props.payload?.followup ?? 0}건 / 안건 ${props.payload?.total ?? 0}건)`]
                  }
                />
                <Bar dataKey="rate" name="후속 발생률" fill={BAR_COLOR} radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      )}

      {activeChart === 'pending' && (
        <ChartCard title={`미결 현황 (후속 대응) — 총 ${pendingMeetings.length}건`}>
          {pendingMeetings.length === 0 ? <EmptyState message="미결 미팅이 없습니다." /> : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {pendingMeetings.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-3 rounded-lg border border-outline-variant/20 px-3 py-2 hover:bg-surface-container-low"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{m.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {m.customer_name ?? m.customer_code ?? '—'} · {m.meeting_date}
                    </p>
                  </div>
                  <span
                    className={[
                      'shrink-0 text-xs font-semibold px-2 py-1 rounded-full',
                      m.daysElapsed >= 30
                        ? 'bg-red-100 text-red-700'
                        : m.daysElapsed >= 7
                        ? 'bg-yellow-100 text-yellow-700'
                        : 'bg-blue-50 text-blue-600',
                    ].join(' ')}
                  >
                    {m.daysElapsed}일 경과
                  </span>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      )}

      {activeChart === 'line' && (
        <ChartCard
          title="라인별 미팅 분포 — 문제/불량 대응 집중도"
          subtitle={periodSubtitle}
          action={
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
          }
        >
          {lineData.length === 0 ? <EmptyState message="라인 데이터가 없습니다." /> : (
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
          )}
        </ChartCard>
      )}

        </div>
        {/* ── 우측 콘텐츠 끝 ── */}
      </div>
    </div>
  );
}
