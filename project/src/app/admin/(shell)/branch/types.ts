export interface Branch {
  id: string;
  customer_line_code: string;
  customer_line_name: string;
  office: string | null;
  country_code: string | null;
  imported_at: string;
  updated_at: string;
}

export type BranchInput = Omit<Branch, 'id' | 'imported_at' | 'updated_at'>;
