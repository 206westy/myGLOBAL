// chart-kit: 대시보드 인덱스(maint-quality, setup-rework, …)들이 공유하는
// 드래그앤드롭 차트 빌더 공용 타입. 메트릭/디멘전 키는 feature 가 좁혀서 주입한다.

export type IndexKind = 'metric' | 'dimension';

export interface IndexDef<K extends string = string> {
  key: K;
  kind: IndexKind;
  label: string;
}

export interface FilterValue<D extends string = string> {
  dimension: D;
  values: string[];
}

export interface ChartCardLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChartCardConfig<M extends string = string, D extends string = string> {
  id: string;
  metrics: M[];
  filters: FilterValue<D>[];
  dateFrom: string | null;   // 'YYYY-MM' — 카드별 데이터 년월 범위 (null = 전체)
  dateTo: string | null;
  brushRange: [number, number];
  layout: ChartCardLayout;
}

export interface FilterOption {
  code: string;
  name: string | null;
  count?: number;            // 드롭다운 정렬/표시용 건수
}
