import { z } from 'zod';
import type { BranchInput } from './types';

export const branchFormSchema = z.object({
  customer_line_name: z.string().min(1, 'Customer line name 은 필수입니다'),
  office: z.string().optional(),
  region: z.string().optional(),
  country_code: z.string().optional(),
});

export type BranchFormValues = z.infer<typeof branchFormSchema>;

const text = (v: string | undefined) => (v && v.length > 0 ? v : null);

export function formToInput(values: BranchFormValues): BranchInput {
  return {
    customer_line_name: values.customer_line_name,
    office: text(values.office),
    region: text(values.region),
    country_code: text(values.country_code),
  };
}
