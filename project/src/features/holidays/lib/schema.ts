import { z } from 'zod';
import type { HolidayCountryInput, HolidayOverrideInput } from './types';

// country picker
export const holidayCountrySchema = z.object({
  country_code: z.string().min(2, '국가 코드를 선택하세요').max(8),
  display_name: z.string().min(1, '표시명은 필수입니다'),
  enabled: z.boolean().default(true),
  note: z.string().optional(),
});

export type HolidayCountryFormValues = z.infer<typeof holidayCountrySchema>;

export function countryFormToInput(v: HolidayCountryFormValues): HolidayCountryInput {
  return {
    country_code: v.country_code.toUpperCase(),
    display_name: v.display_name,
    enabled: v.enabled,
    note: v.note && v.note.length > 0 ? v.note : null,
  };
}

// override
export const holidayOverrideSchema = z.object({
  country_code: z.string().min(2),
  region_code: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD 형식으로 입력하세요'),
  name: z.string().min(1, '이름은 필수입니다'),
  type: z.enum(['public', 'bank', 'observance', 'school', 'optional']),
  action: z.enum(['add', 'remove', 'modify']),
  reason: z.string().optional(),
});

export type HolidayOverrideFormValues = z.infer<typeof holidayOverrideSchema>;

export function overrideFormToInput(v: HolidayOverrideFormValues): HolidayOverrideInput {
  return {
    country_code: v.country_code.toUpperCase(),
    region_code: v.region_code && v.region_code.length > 0 ? v.region_code : null,
    date: v.date,
    name: v.name,
    type: v.type,
    action: v.action,
    reason: v.reason && v.reason.length > 0 ? v.reason : null,
  };
}
