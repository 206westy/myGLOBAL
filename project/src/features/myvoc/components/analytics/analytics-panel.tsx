'use client';

import { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useMeetings } from '../../hooks/use-meetings';
import {
  filterMeetings,
  aggAnalyticsSummary,
  aggByBusinessType,
  aggByCustomer,
  aggByCountry,
  aggByMeetingType,
  aggByLine,
  aggFollowupRate,
  aggByMonthlyStatus,
  aggCustomerMonthHeatmap,
  DEFAULT_FILTER,
  dateRangeOf,
} from '../../lib/filters';
import { useVocFilterStore } from '../../hooks/use-voc-filter-store';
import { VocFilterBar } from '../shared/voc-filter-bar';
import { StatCard } from '../overview/stat-card';
import { ChartCard, EmptyState } from './chart-card';
import { MonthlyTrendChart } from './monthly-trend-chart';
import { PendingList } from './pending-list';
import { DashboardTab } from './dashboard-tab';
import { DistributionTab } from './distribution-tab';
import { CustomerHeatmapTab } from './customer-heatmap-tab';

const BAR_COLOR = '#3B82F6';

type TabKey = 'dashboard' | 'dist' | 'monthly' | 'heatmap' | 'pending' | 'followupRate';

const ANALYTICS_TABS: { key: TabKey; label: string }[] = [
  { key: 'dashboard',    label: '대시보드' },
  { key: 'dist',         label: '분포' },
  { key: 'monthly',      label: '월별 추이' },
  { key: 'heatmap',      label: '고객 히트맵' },
  { key: 'pending',      label: '미결 현황' },
  { key: 'followupRate', label: '후속 발생률' },
];

export function AnalyticsPanel() {
  const { data: meetings = [], isLoading } = useMeetings();
  const { countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes, period } = useVocFilterStore();
  const filter = useMemo(
    () => ({ ...DEFAULT_FILTER, countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes, period }),
    [countryCode, businessTypeCode, customerCode, customerLineCode, meetingTypes, period],
  );
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  const data = useMemo(() => filterMeetings(meetings, filter), [meetings, filter]);

  const sum           = useMemo(() => aggAnalyticsSummary(data), [data]);
  const btStat        = useMemo(() => aggByBusinessType(data), [data]);
  const typeStat      = useMemo(() => aggByMeetingType(data), [data]);
  const customers     = useMemo(() => aggByCustomer(data), [data]);
  const countries     = useMemo(() => aggByCountry(data), [data]);
  const monthlyStatus = useMemo(() => aggByMonthlyStatus(data), [data]);
  const followupRate  = useMemo(() => aggFollowupRate(data), [data]);
  const lineData      = useMemo(() => aggByLine(data), [data]);
  const heatmap       = useMemo(() => aggCustomerMonthHeatmap(data), [data]);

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

  const momSub =
    sum.momRate === null
      ? '전월 데이터 없음'
      : sum.momRate > 0
      ? `전월 대비 ▲${sum.momRate}%`
      : sum.momRate < 0
      ? `전월 대비 ▼${Math.abs(sum.momRate)}%`
      : '전월 대비 0%';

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
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard label="전체 미팅" value={sum.total} />
            <StatCard label="예정"      value={sum.scheduled} colorClass="text-blue-600" />
            <StatCard label="완료"      value={sum.completed} colorClass="text-green-600" />
            <StatCard label="완료율"    value={`${sum.completion_rate}%`} colorClass="text-primary" sub="취소 제외" />
            <StatCard
              label="미결"
              value={sum.pending}
              colorClass={sum.pending > 0 ? 'text-red-600' : 'text-foreground'}
              sub="후속 대응 필요"
            />
            <StatCard label="이번 달" value={sum.thisMonthCount} sub={momSub} />
          </div>

          {/* 탭 */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)}>
            <TabsList className="flex-wrap h-auto gap-1 p-1">
              {ANALYTICS_TABS.map((t) => (
                <TabsTrigger key={t.key} value={t.key} className="text-xs">{t.label}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {activeTab === 'dashboard' && (
            <DashboardTab
              monthlyStatus={monthlyStatus}
              btStat={btStat}
              customers={customers}
              pendingMeetings={pendingMeetings}
              periodSubtitle={periodSubtitle}
              onShowPending={() => setActiveTab('pending')}
            />
          )}

          {activeTab === 'dist' && (
            <DistributionTab
              data={{ btStat, typeStat, customers, countries, lineData }}
              periodSubtitle={periodSubtitle}
            />
          )}

          {activeTab === 'monthly' && (
            <ChartCard title="월별 미팅 추이" subtitle={periodSubtitle}>
              {monthlyStatus.length === 0 ? <EmptyState /> : (
                <MonthlyTrendChart data={monthlyStatus} />
              )}
            </ChartCard>
          )}

          {activeTab === 'heatmap' && (
            <CustomerHeatmapTab data={heatmap} periodSubtitle={periodSubtitle} />
          )}

          {activeTab === 'pending' && (
            <ChartCard title={`미결 현황 (후속 대응) — 총 ${pendingMeetings.length}건`}>
              {pendingMeetings.length === 0 ? <EmptyState message="미결 미팅이 없습니다." /> : (
                <PendingList items={pendingMeetings} className="space-y-2 max-h-96 overflow-y-auto" />
              )}
            </ChartCard>
          )}

          {activeTab === 'followupRate' && (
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
        </div>
        {/* ── 우측 콘텐츠 끝 ── */}
      </div>
    </div>
  );
}
