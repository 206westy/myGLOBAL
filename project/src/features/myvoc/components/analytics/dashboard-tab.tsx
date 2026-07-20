'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { ChartCard, EmptyState } from './chart-card';
import { MonthlyTrendChart, type MonthlyStatusDatum } from './monthly-trend-chart';
import { PendingList, type PendingMeeting } from './pending-list';

const BAR_COLOR = '#3B82F6';
const TOP_CUSTOMER_COUNT = 6;
const TOP_PENDING_COUNT = 5;

export function DashboardTab({
  monthlyStatus,
  btStat,
  customers,
  pendingMeetings,
  periodSubtitle,
  onShowPending,
}: {
  monthlyStatus: MonthlyStatusDatum[];
  btStat: { model: string; count: number }[];
  customers: { customer: string; count: number }[];
  pendingMeetings: PendingMeeting[];
  periodSubtitle?: string;
  onShowPending: () => void;
}) {
  const topCustomers = customers.slice(0, TOP_CUSTOMER_COUNT);
  const topPending = pendingMeetings.slice(0, TOP_PENDING_COUNT);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <ChartCard title="월별 미팅 추이" subtitle={periodSubtitle}>
        {monthlyStatus.length === 0 ? <EmptyState /> : (
          <MonthlyTrendChart data={monthlyStatus} height={240} />
        )}
      </ChartCard>

      <ChartCard title="Business Type별 미팅 수" subtitle={periodSubtitle}>
        {btStat.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={btStat} margin={{ left: -20 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="#0000000d" />
              <XAxis dataKey="model" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value: number) => [`${value}건`]} />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[6, 6, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="고객사별 미팅 수"
        subtitle={customers.length > TOP_CUSTOMER_COUNT ? `상위 ${TOP_CUSTOMER_COUNT}개` : periodSubtitle}
      >
        {topCustomers.length === 0 ? <EmptyState /> : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={topCustomers} layout="vertical" margin={{ left: 20, right: 10 }}>
              <CartesianGrid horizontal={false} stroke="#0000000d" />
              <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="customer" tick={{ fontSize: 12 }} width={100} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value: number) => [`${value}건`]} />
              <Bar dataKey="count" fill={BAR_COLOR} radius={[0, 6, 6, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title={`미결 Top ${TOP_PENDING_COUNT}`}
        subtitle="경과일 오래된 순"
        action={
          <button
            onClick={onShowPending}
            className="rounded border border-outline-variant/30 px-2.5 py-1 text-xs text-muted-foreground hover:bg-surface-container-low hover:text-foreground"
          >
            전체 보기
          </button>
        }
      >
        {topPending.length === 0 ? (
          <EmptyState message="미결 미팅이 없습니다." />
        ) : (
          <PendingList items={topPending} />
        )}
      </ChartCard>
    </div>
  );
}
