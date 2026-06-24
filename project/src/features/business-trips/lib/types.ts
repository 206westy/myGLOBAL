// DB 행: business_trips
export interface BusinessTrip {
  id: string;
  personnel_id: number;
  name_snapshot: string;
  source_country_code: string | null;
  source_branch: string[];
  target_country_code: string | null;
  target_branch: string[];
  company: string | null;
  level: number | null;
  group_code: string | null;
  model_name: string | null;
  gsr_no: string | null;
  remark: string | null;
  start_date: string;     // YYYY-MM-DD
  end_date: string;       // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export type BusinessTripInput = Omit<
  BusinessTrip,
  'id' | 'created_at' | 'updated_at'
>;

// 인원 picker 옵션 — personnel + personnel_branches 조인.
// 선택 시 출장 폼의 company / level / group / source country/branch 를 자동 채움.
export interface PersonnelPickerOption {
  personnel_id: number;
  worker_id: string;
  name: string;
  company: string | null;
  engineer_level: number | null;
  subsidiary: string | null;
  country_code: string | null;
  branches: string[];
}
