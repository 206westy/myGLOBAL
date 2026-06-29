import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import { mergeHolidays } from '../lib/merge';
import type {
  HolidayCalendarPayload,
  HolidayCountry,
  HolidayCountryInput,
  HolidayGoogleImport,
  HolidayOverride,
  HolidayOverrideInput,
} from '../lib/types';

const COUNTRIES = 'holiday_countries';
const OVERRIDES = 'holiday_overrides';
const GOOGLE_IMPORTS = 'holiday_google_imports';

// ─────────────────────────────────────────────────────────────
// holiday_countries
// ─────────────────────────────────────────────────────────────

export async function listHolidayCountries(): Promise<HolidayCountry[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(COUNTRIES)
    .select('*')
    .order('display_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as HolidayCountry[];
}

export async function insertHolidayCountry(
  input: HolidayCountryInput,
): Promise<HolidayCountry> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(COUNTRIES)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as HolidayCountry;
}

export async function patchHolidayCountry(
  code: string,
  input: Partial<HolidayCountryInput>,
): Promise<HolidayCountry> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(COUNTRIES)
    .update(input)
    .eq('country_code', code)
    .select()
    .single();
  if (error) throw error;
  return data as HolidayCountry;
}

export async function removeHolidayCountry(code: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(COUNTRIES).delete().eq('country_code', code);
  if (error) throw error;
}

// ─────────────────────────────────────────────────────────────
// holiday_overrides
// ─────────────────────────────────────────────────────────────

export async function listHolidayOverrides(
  countryCode: string,
  year?: number,
): Promise<HolidayOverride[]> {
  const supabase = createServiceClient();
  let q = supabase
    .from(OVERRIDES)
    .select('*')
    .eq('country_code', countryCode)
    .order('date', { ascending: true });
  if (typeof year === 'number') {
    q = q.gte('date', `${year}-01-01`).lte('date', `${year}-12-31`);
  }
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as HolidayOverride[];
}

export async function insertHolidayOverride(
  input: HolidayOverrideInput,
): Promise<HolidayOverride> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(OVERRIDES)
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as HolidayOverride;
}

export async function patchHolidayOverride(
  id: string,
  input: Partial<HolidayOverrideInput>,
): Promise<HolidayOverride> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(OVERRIDES)
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as HolidayOverride;
}

export async function removeHolidayOverride(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from(OVERRIDES).delete().eq('id', id);
  if (error) throw error;
}

// ─────────────────────────────────────────────────────────────
// holiday_google_imports (sync 스크립트가 SQL 로 적재)
// ─────────────────────────────────────────────────────────────

export async function listHolidayGoogleImports(
  countryCode: string,
  year?: number,
): Promise<HolidayGoogleImport[]> {
  const supabase = createServiceClient();
  let q = supabase
    .from(GOOGLE_IMPORTS)
    .select('*')
    .eq('country_code', countryCode)
    .order('date', { ascending: true });
  if (typeof year === 'number') {
    q = q.gte('date', `${year}-01-01`).lte('date', `${year}-12-31`);
  }
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as HolidayGoogleImport[];
}

// ─────────────────────────────────────────────────────────────
// lu_countries 룩업 — 국가 picker 옵션 소스
// ─────────────────────────────────────────────────────────────

export interface CountryLookup {
  code: string;
  name_ko: string | null;
  name_en: string | null;
}

export async function listLookupCountries(): Promise<CountryLookup[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .schema('lookup')
    .from('lu_countries')
    .select('code, name_ko, name_en')
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CountryLookup[];
}

// ─────────────────────────────────────────────────────────────
// 머지된 캘린더 응답: google imports + manual overrides
// ─────────────────────────────────────────────────────────────

export async function getHolidayCalendar(
  countryCode: string,
  year: number,
): Promise<HolidayCalendarPayload> {
  const [overrides, googleImports] = await Promise.all([
    listHolidayOverrides(countryCode, year),
    listHolidayGoogleImports(countryCode, year),
  ]);
  const holidays = mergeHolidays(googleImports, overrides);
  return {
    country_code: countryCode,
    year,
    holidays,
    overrides,
    google_imports: googleImports,
  };
}
