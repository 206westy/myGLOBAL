export interface Personnel {
  id: number;
  company_code: string | null;
  company: string | null;
  worker_id: string;
  name: string;
  engineer_level: number | null;
  hire_date: string | null;
  quit_date: string | null;
  country_code: string | null;
  subsidiary: string | null;
  division: string | null;
  branch: string | null;
  job: string | null;
  first_multi_model: string | null;
  first_multi_level_start: string | null;
  second_multi_model: string | null;
  second_multi_level_start: string | null;
  third_multi_model: string | null;
  third_multi_level_start: string | null;
  fourth_multi_model: string | null;
  fourth_multi_level_start: string | null;
  created_at: string;
  updated_at: string;
}

export type PersonnelInput = Omit<Personnel, 'id' | 'created_at' | 'updated_at'>;
