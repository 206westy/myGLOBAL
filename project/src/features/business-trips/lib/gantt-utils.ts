import type { BusinessTrip } from './types';

// ─────────────────────────────────────────────────────────────
// 날짜 / 위치 계산
// ─────────────────────────────────────────────────────────────

/** YYYY-MM-DD → UTC ms (정오 기준 — DST 회피) */
export function toMs(date: string): number {
  // 'YYYY-MM-DD' 만 가정. 시간대 영향을 줄이기 위해 UTC 자정 사용.
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** 연도 범위 [startYear-01-01, endYear-12-31] 의 ms */
export function yearRangeMs(startYear: number, endYear: number): {
  start: number;
  end: number;
  totalDays: number;
} {
  const start = Date.UTC(startYear, 0, 1);
  const end = Date.UTC(endYear, 11, 31, 23, 59, 59);
  const totalDays = (end - start) / (24 * 60 * 60 * 1000);
  return { start, end, totalDays };
}

/** 트립의 시작 위치를 timeline 너비의 % 로 반환 (0~100) */
export function positionPercent(
  tripStart: string,
  rangeStartMs: number,
  totalDays: number,
): number {
  const days = (toMs(tripStart) - rangeStartMs) / (24 * 60 * 60 * 1000);
  return Math.max(0, (days / totalDays) * 100);
}

/** 트립 막대 너비 % (0.5 ~ 100) */
export function widthPercent(
  tripStart: string,
  tripEnd: string,
  totalDays: number,
): number {
  const days =
    (toMs(tripEnd) - toMs(tripStart)) / (24 * 60 * 60 * 1000) + 1;
  return Math.min(100, Math.max(0.5, (days / totalDays) * 100));
}

/** 현재 위치 % (오늘선) */
export function currentPercent(rangeStartMs: number, totalDays: number): number {
  const days = (Date.now() - rangeStartMs) / (24 * 60 * 60 * 1000);
  return Math.max(0, Math.min(100, (days / totalDays) * 100));
}

/** 트립 기간 (일) — 양 끝 포함 */
export function tripDays(startDate: string, endDate: string): number {
  return (toMs(endDate) - toMs(startDate)) / (24 * 60 * 60 * 1000) + 1;
}

// ─────────────────────────────────────────────────────────────
// 레인 할당 — 한 사람의 겹치는 트립을 별도 레인에 배치
// (interval scheduling — 시작일 정렬 후 가장 일찍 끝난 레인 재사용)
// ─────────────────────────────────────────────────────────────

export function assignLanes(trips: BusinessTrip[]): {
  laneByTripId: Map<string, number>;
  numLanes: number;
} {
  const sorted = [...trips].sort((a, b) => toMs(a.start_date) - toMs(b.start_date));
  const laneEnds: number[] = []; // 각 레인의 마지막 end ms
  const laneByTripId = new Map<string, number>();
  for (const t of sorted) {
    const startMs = toMs(t.start_date);
    const endMs = toMs(t.end_date);
    let lane = laneEnds.findIndex((e) => e < startMs);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(endMs);
    } else {
      laneEnds[lane] = endMs;
    }
    laneByTripId.set(t.id, lane);
  }
  return { laneByTripId, numLanes: Math.max(1, laneEnds.length) };
}

// ─────────────────────────────────────────────────────────────
// 그룹화: 이름 기준 (alphabetical)
// ─────────────────────────────────────────────────────────────

export function groupByName(
  trips: BusinessTrip[],
): { name: string; trips: BusinessTrip[] }[] {
  const map = new Map<string, BusinessTrip[]>();
  for (const t of trips) {
    const name = t.name_snapshot || '(no name)';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(t);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b, 'ko'))
    .map(([name, trips]) => ({ name, trips }));
}

// ─────────────────────────────────────────────────────────────
// 상태 카운트
// ─────────────────────────────────────────────────────────────

export function countByStatus(trips: BusinessTrip[]): {
  current: number;
  completed: number;
  upcoming: number;
} {
  const now = Date.now();
  const today = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
  );
  let current = 0;
  let completed = 0;
  let upcoming = 0;
  for (const t of trips) {
    const s = toMs(t.start_date);
    const e = toMs(t.end_date);
    if (e < today) completed += 1;
    else if (s > today) upcoming += 1;
    else if (s <= now && now <= e + 24 * 60 * 60 * 1000) current += 1;
  }
  return { current, completed, upcoming };
}
