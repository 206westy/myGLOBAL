import { type AggPoint, type Granularity, type MetricKey } from './types';

// AggPoint(월 grain, 가산 카운트)를 화면 granularity 로 롤업하고
// 비가산 지표(rate 류)는 롤업 후 계산한다.

export interface MetricPoint {
  period: string;
  rework_rate: number;
  rework_cnt: number;
  order_cnt: number;
  rework_hours: number;
  escalation_rate: number;
  rework_1st: number;
  rework_2nd: number;
  rework_3rd: number;
}

const periodOf = (month: string, granularity: Granularity): string => {
  const [y, m] = month.split('-').map(Number);
  if (granularity === 'year') return `${y}`;
  if (granularity === 'quarter') return `${y} Q${Math.ceil(m / 3)}`;
  return month.slice(0, 7);
};

export function rollup(points: AggPoint[], granularity: Granularity): MetricPoint[] {
  const buckets = new Map<string, AggPoint[]>();
  for (const p of points) {
    if (!p.period) continue;
    const key = periodOf(p.period, granularity);
    buckets.set(key, [...(buckets.get(key) ?? []), p]);
  }

  return [...buckets.entries()]
    .map(([period, rows]) => {
      const sum = (f: (r: AggPoint) => number) => rows.reduce((s, r) => s + f(r), 0);
      const orderCnt = sum((r) => r.orderCnt);
      const reworkCnt = sum((r) => r.reworkCnt);
      const r2 = sum((r) => r.rework2ndCnt);
      const r3 = sum((r) => r.rework3rdCnt);
      return {
        period,
        rework_rate: orderCnt > 0 ? +((reworkCnt / orderCnt) * 100).toFixed(2) : 0,
        rework_cnt: reworkCnt,
        order_cnt: orderCnt,
        rework_hours: +(sum((r) => r.reworkWorkMinSum) / 60).toFixed(0),
        escalation_rate: reworkCnt > 0 ? +(((r2 + r3) / reworkCnt) * 100).toFixed(1) : 0,
        rework_1st: sum((r) => r.rework1stCnt),
        rework_2nd: r2,
        rework_3rd: r3,
      };
    })
    .sort((a, b) => a.period.localeCompare(b.period));
}

export function granularityForRange(monthsInView: number): Granularity {
  if (monthsInView >= 60) return 'year';
  if (monthsInView >= 12) return 'quarter';
  return 'month';
}

export function summarize(points: MetricPoint[]) {
  const orderCnt = points.reduce((s, p) => s + p.order_cnt, 0);
  const reworkCnt = points.reduce((s, p) => s + p.rework_cnt, 0);
  const r23 = points.reduce((s, p) => s + p.rework_2nd + p.rework_3rd, 0);
  const hours = points.reduce((s, p) => s + p.rework_hours, 0);
  return {
    orderCnt,
    reworkCnt,
    reworkRate: orderCnt > 0 ? +((reworkCnt / orderCnt) * 100).toFixed(2) : 0,
    escalationRate: reworkCnt > 0 ? +((r23 / reworkCnt) * 100).toFixed(1) : 0,
    reworkHours: hours,
  };
}

// p-관리도(불량률 관리도): 월별 리워크율의 3σ 관리한계.
// UCL/LCL_i = p̄ ± 3·√(p̄(1-p̄)/n_i) — 표본크기(월 오더수)에 따라 한계가 변동한다.
export function pChartLimits(points: MetricPoint[]) {
  const totalOrders = points.reduce((s, p) => s + p.order_cnt, 0);
  const totalReworks = points.reduce((s, p) => s + p.rework_cnt, 0);
  const pBar = totalOrders > 0 ? totalReworks / totalOrders : 0;

  return points.map((p) => {
    const sigma = p.order_cnt > 0 ? Math.sqrt((pBar * (1 - pBar)) / p.order_cnt) : 0;
    return {
      period: p.period,
      center: +(pBar * 100).toFixed(2),
      ucl: +((pBar + 3 * sigma) * 100).toFixed(2),
      lcl: +(Math.max(0, pBar - 3 * sigma) * 100).toFixed(2),
      violation: p.order_cnt > 0 && p.rework_rate > +((pBar + 3 * sigma) * 100).toFixed(2),
    };
  });
}

// 파레토: rework_cnt 내림차순 + 누적 %
export function pareto(rows: { key: string; label: string; reworkCnt: number; orderCnt: number }[]) {
  const sorted = [...rows].sort((a, b) => b.reworkCnt - a.reworkCnt);
  const total = sorted.reduce((s, r) => s + r.reworkCnt, 0);
  let cum = 0;
  return sorted.map((r) => {
    cum += r.reworkCnt;
    return {
      ...r,
      reworkRate: r.orderCnt > 0 ? +((r.reworkCnt / r.orderCnt) * 100).toFixed(2) : 0,
      cumPct: total > 0 ? +((cum / total) * 100).toFixed(1) : 0,
    };
  });
}

export const RATE_METRICS: MetricKey[] = ['rework_rate', 'escalation_rate'];
export const isRateMetric = (m: MetricKey) => RATE_METRICS.includes(m);
