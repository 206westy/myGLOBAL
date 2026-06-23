// DB 행: 앱이 다루는 국가
export interface HolidayCountry {
  country_code: string;
  display_name: string;
  enabled: boolean;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type HolidayCountryInput = Pick<HolidayCountry, 'country_code' | 'display_name'> &
  Partial<Pick<HolidayCountry, 'enabled' | 'note'>>;

export type HolidayType = 'public' | 'bank' | 'observance' | 'school' | 'optional';
export type HolidayOverrideAction = 'add' | 'remove' | 'modify';

// DB 행: 라이브러리 베이스라인을 보정하는 오버라이드
export interface HolidayOverride {
  id: string;
  country_code: string;
  region_code: string | null;
  date: string;            // YYYY-MM-DD
  name: string;
  type: HolidayType;
  action: HolidayOverrideAction;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

export type HolidayOverrideInput = Omit<
  HolidayOverride,
  'id' | 'created_at' | 'updated_at'
>;

// DB 행: Google Calendar API 임포트 결과
export interface HolidayGoogleImport {
  country_code: string;
  date: string;            // YYYY-MM-DD
  name: string;
  type: HolidayType;
  raw: Record<string, unknown> | null;
  imported_at: string;
  imported_by: string | null;
}

// 머지 결과: 화면/외부 사용자가 보는 최종 휴일 한 건
export type HolidaySource = 'library' | 'google' | 'manual';

export interface Holiday {
  country_code: string;
  region_code: string | null;
  date: string;            // YYYY-MM-DD
  name: string;
  type: HolidayType;
  source: HolidaySource;
  override_id?: string;    // source === 'manual' 일 때만
  reason?: string | null;
}

// 캘린더 뷰 응답: 머지된 휴일 + 디버깅용 raw 오버라이드/임포트까지 함께
export interface HolidayCalendarPayload {
  country_code: string;
  year: number;
  holidays: Holiday[];
  overrides: HolidayOverride[];
  google_imports: HolidayGoogleImport[];
}
