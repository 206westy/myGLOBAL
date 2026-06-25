// DB 행: model_series
export interface ModelSeries {
  model_name: string;
  series: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type ModelSeriesInput = Pick<ModelSeries, 'model_name' | 'series'> &
  Partial<Pick<ModelSeries, 'note'>>;

// 화면용 머지 결과: lu_models distinct(name) + 시리즈 매핑 + 코드 카운트
export interface ModelRow {
  model_name: string;       // lu_models.name 원본
  series: string | null;
  note: string | null;
  code_count: number;       // 이 name 으로 등록된 lu_models 행 수
  updated_at: string | null;
}
