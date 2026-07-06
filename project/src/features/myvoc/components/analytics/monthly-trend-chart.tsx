'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';

export interface MonthlyStatusDatum {
  month: string;
  completed: number;
  scheduled: number;
  cancelled: number;
  total: number;
}

const STATUS_COLORS = {
  completed: '#34d399',
  scheduled: '#818cf8',
  cancelled: '#cbd5e1',
} as const;

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload?: MonthlyStatusDatum }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  if (!d) return null;
  return (
    <div className="rounded-lg border border-outline-variant/30 bg-card px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-foreground mb-1">{label}</p>
      <p style={{ color: STATUS_COLORS.completed }}>완료 {d.completed}건</p>
      <p style={{ color: STATUS_COLORS.scheduled }}>예정 {d.scheduled}건</p>
      <p className="text-muted-foreground">취소 {d.cancelled}건</p>
      <p className="mt-1 border-t border-outline-variant/30 pt-1 font-semibold text-foreground">
        합계 {d.total}건
      </p>
    </div>
  );
}

// 월별 추이 스택 차트 — 막대 전체 높이 = 월 총 건수, 아래→위: 완료 → 예정 → 취소
export function MonthlyTrendChart({
  data,
  height = 260,
}: {
  data: MonthlyStatusDatum[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: -20, right: 10 }}>
        <CartesianGrid vertical={false} stroke="#0000000d" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<TrendTooltip />} />
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12 }}
        />
        <Bar dataKey="completed" name="완료" stackId="s" fill={STATUS_COLORS.completed} stroke="#ffffff" strokeWidth={1} maxBarSize={40} />
        <Bar dataKey="scheduled" name="예정" stackId="s" fill={STATUS_COLORS.scheduled} stroke="#ffffff" strokeWidth={1} maxBarSize={40} />
        <Bar dataKey="cancelled" name="취소" stackId="s" fill={STATUS_COLORS.cancelled} stroke="#ffffff" strokeWidth={1} radius={[6, 6, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}
