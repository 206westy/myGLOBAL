import { z } from 'zod';
import type { BusinessTripInput } from './types';

export const businessTripFormSchema = z
  .object({
    personnel_id: z.number().int().positive('Select a personnel from the picker'),
    name_snapshot: z.string().min(1, 'Name is required'),
    source_country_code: z.string().optional(),
    source_branch: z.array(z.string()).default([]),
    target_country_code: z.string().optional(),
    target_branch: z.array(z.string()).default([]),
    company: z.string().optional(),
    level: z.string().optional(),
    group_code: z.string().optional(),
    model_name: z.array(z.string()).default([]),
    gsr_no: z.string().optional(),
    remark: z.string().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date is required'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date is required'),
  })
  .refine((v) => v.start_date <= v.end_date, {
    message: 'End date must be on or after start date',
    path: ['end_date'],
  });

export type BusinessTripFormValues = z.infer<typeof businessTripFormSchema>;

const text = (v: string | undefined) => (v && v.length > 0 ? v : null);

export function formToInput(v: BusinessTripFormValues): BusinessTripInput {
  return {
    personnel_id: v.personnel_id,
    name_snapshot: v.name_snapshot,
    source_country_code: text(v.source_country_code),
    source_branch: v.source_branch ?? [],
    target_country_code: text(v.target_country_code),
    target_branch: v.target_branch ?? [],
    company: text(v.company),
    level: v.level ? Number(v.level) : null,
    group_code: text(v.group_code),
    model_name: v.model_name ?? [],
    gsr_no: text(v.gsr_no),
    remark: text(v.remark),
    start_date: v.start_date,
    end_date: v.end_date,
  };
}
