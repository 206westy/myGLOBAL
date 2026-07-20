import { z } from 'zod';
import type { PersonnelInput } from './types';

export const personnelFormSchema = z.object({
  worker_id: z.string().min(1, '사번은 필수입니다'),
  name: z.string().min(1, '이름은 필수입니다'),
  engineer_level: z.string().optional(),
  company_code: z.string().optional(),
  company: z.string().optional(),
  hire_date: z.string().optional(),
  quit_date: z.string().optional(),
  country_code: z.string().optional(),
  subsidiary: z.string().optional(),
  divisions: z.array(z.string()).default([]),
  branches: z.array(z.string()).default([]),
  job: z.string().optional(),
  first_multi_model: z.string().optional(),
  first_multi_level_start: z.string().optional(),
  second_multi_model: z.string().optional(),
  second_multi_level_start: z.string().optional(),
  third_multi_model: z.string().optional(),
  third_multi_level_start: z.string().optional(),
  fourth_multi_model: z.string().optional(),
  fourth_multi_level_start: z.string().optional(),
});

export type PersonnelFormValues = z.infer<typeof personnelFormSchema>;

const text = (v: string | undefined) => (v && v.length > 0 ? v : null);
const num = (v: string | undefined) => {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function formToInput(values: PersonnelFormValues): PersonnelInput {
  return {
    worker_id: values.worker_id,
    name: values.name,
    engineer_level: num(values.engineer_level),
    company_code: text(values.company_code),
    company: text(values.company),
    hire_date: text(values.hire_date),
    quit_date: text(values.quit_date),
    country_code: text(values.country_code),
    subsidiary: text(values.subsidiary),
    divisions: values.divisions ?? [],
    branches: values.branches ?? [],
    job: text(values.job),
    first_multi_model: text(values.first_multi_model),
    first_multi_level_start: text(values.first_multi_level_start),
    second_multi_model: text(values.second_multi_model),
    second_multi_level_start: text(values.second_multi_level_start),
    third_multi_model: text(values.third_multi_model),
    third_multi_level_start: text(values.third_multi_level_start),
    fourth_multi_model: text(values.fourth_multi_model),
    fourth_multi_level_start: text(values.fourth_multi_level_start),
  };
}
