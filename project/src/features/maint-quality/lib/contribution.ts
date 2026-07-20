import type { ContributionNode } from './types';

// Detail 탭 기여도 표시 로직: RPC 원시 노드(코드+기여) → 화면 행(명칭+Others 병합+워터폴 좌표).
// 분해 수식·불변식은 DB RPC(get_maint_rework_contribution)가 소유 — 여기선 표현만 담당한다.

export const OTHERS_CODE = '__others__';

// 절대값 기여가 이 값(%p) 미만이거나 TOP_N 밖인 항목은 Others 로 병합 (PRD §7 노드>12).
const DEFAULT_TOP_N = 12;
const DEFAULT_MIN_ABS = 0.01;

export interface ContribRow {
  code: string;             // groupKey 또는 OTHERS_CODE
  label: string;            // 룩업 명칭 (없으면 코드)
  delta: number;            // 기여도 %p
  rateP0: number;
  rateP1: number;
  hasChildren: boolean;     // Others·리프는 false
  isNew: boolean;           // P0 무존재(신규)
  orderCntP1: number;
  reworkCntP1: number;
}

// `+0.62%p` / `−0.30%p` (색각 대응 이중 인코딩용 부호 라벨). 마이너스는 U+2212.
export function formatDelta(d: number): string {
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  return `${sign}${Math.abs(d).toFixed(2)}%p`;
}

export function buildContribRows(
  nodes: ContributionNode[],
  names: Map<string, string>,
  opts: { topN?: number; minAbs?: number } = {},
): ContribRow[] {
  const topN = opts.topN ?? DEFAULT_TOP_N;
  const minAbs = opts.minAbs ?? DEFAULT_MIN_ABS;

  const toRow = (n: ContributionNode): ContribRow => ({
    code: n.groupKey,
    label: names.get(n.groupKey) ?? n.groupKey,
    delta: n.delta,
    rateP0: n.rateP0,
    rateP1: n.rateP1,
    hasChildren: n.hasChildren,
    isNew: n.orderCntP0 === 0 && n.orderCntP1 > 0,
    orderCntP1: n.orderCntP1,
    reworkCntP1: n.reworkCntP1,
  });

  // RPC 가 delta desc 로 반환 — 유의미 항목과 나머지(Others 후보) 분리.
  const significant = nodes.filter((n) => Math.abs(n.delta) >= minAbs);
  const kept = significant.slice(0, topN).map(toRow);
  const merged = [
    ...significant.slice(topN),
    ...nodes.filter((n) => Math.abs(n.delta) < minAbs),
  ];

  if (merged.length > 0) {
    const deltaSum = merged.reduce((s, n) => s + n.delta, 0);
    kept.push({
      code: OTHERS_CODE,
      label: `Others (${merged.length})`,
      delta: +deltaSum.toFixed(4),
      rateP0: 0,
      rateP1: 0,
      hasChildren: false,
      isNew: false,
      orderCntP1: merged.reduce((s, n) => s + n.orderCntP1, 0),
      reworkCntP1: merged.reduce((s, n) => s + n.reworkCntP1, 0),
    });
  }

  return kept;
}

// 워터폴 부동막대 좌표: 각 행의 누적 시작(base) + 절대 높이(value).
// base 는 투명 스택, value 는 부호색 스택으로 그린다.
export interface WaterfallBar {
  row: ContribRow;
  base: number;   // 투명 스택 높이
  value: number;  // 막대 절대 높이(|delta|)
}

export function toWaterfallBars(rows: ContribRow[]): { bars: WaterfallBar[]; total: number } {
  let cum = 0;
  const bars = rows.map((row) => {
    const start = cum;
    cum += row.delta;
    return { row, base: Math.min(start, cum), value: Math.abs(row.delta) };
  });
  return { bars, total: +cum.toFixed(4) };
}

// Pareto: 악화(+) 기여만, 내림차순 + 누적 %.
export function toParetoRows(rows: ContribRow[]) {
  const positives = rows
    .filter((r) => r.delta > 0 && r.code !== OTHERS_CODE)
    .sort((a, b) => b.delta - a.delta);
  const total = positives.reduce((s, r) => s + r.delta, 0);
  let cum = 0;
  return positives.map((r) => {
    cum += r.delta;
    return { ...r, cumPct: total > 0 ? +((cum / total) * 100).toFixed(1) : 0 };
  });
}
