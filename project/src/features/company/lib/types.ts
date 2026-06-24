// DB 행: company_normalizations
export interface CompanyNormalization {
  raw_name: string;
  normalized_name: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type CompanyNormalizationInput = Pick<
  CompanyNormalization,
  'raw_name' | 'normalized_name'
> &
  Partial<Pick<CompanyNormalization, 'note'>>;

// upsert 결과 — 매핑 저장 + 같은 raw 값을 가진 personnel 행 갱신 카운트
export interface CompanyNormalizationSaveResult {
  normalization: CompanyNormalization;
  personnel_updated: number;
}

// 화면용 머지 결과: lu_personnel 의 distinct company + 정규화 매핑 + 인원 수
export interface CompanyRow {
  raw_name: string;             // lu_personnel.company 원본
  normalized_name: string | null;
  note: string | null;
  count: number;                // 이 raw_name 으로 등록된 lu_personnel 행 수
  updated_at: string | null;
}
