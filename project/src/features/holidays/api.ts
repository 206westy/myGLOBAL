'use client';

import type {
  HolidayCalendarPayload,
  HolidayCountry,
  HolidayCountryInput,
  HolidayOverride,
  HolidayOverrideInput,
} from './lib/types';

// tier 1: BFF(route handler) 만 호출. DB 직접 호출 X.

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = `요청 실패 (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // ignore body parse failure
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { 'content-type': 'application/json' };

// countries
export async function fetchHolidayCountries(): Promise<HolidayCountry[]> {
  return jsonFetch<HolidayCountry[]>('/api/holidays/countries');
}

export async function createHolidayCountry(
  input: HolidayCountryInput,
): Promise<HolidayCountry> {
  return jsonFetch<HolidayCountry>('/api/holidays/countries', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function updateHolidayCountry(
  code: string,
  input: Partial<HolidayCountryInput>,
): Promise<HolidayCountry> {
  return jsonFetch<HolidayCountry>(`/api/holidays/countries/${code}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deleteHolidayCountry(code: string): Promise<void> {
  await jsonFetch<{ ok: true }>(`/api/holidays/countries/${code}`, {
    method: 'DELETE',
  });
}

// overrides
export async function createHolidayOverride(
  input: HolidayOverrideInput,
): Promise<HolidayOverride> {
  return jsonFetch<HolidayOverride>('/api/holidays/overrides', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function updateHolidayOverride(
  id: string,
  input: Partial<HolidayOverrideInput>,
): Promise<HolidayOverride> {
  return jsonFetch<HolidayOverride>(`/api/holidays/overrides/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deleteHolidayOverride(id: string): Promise<void> {
  await jsonFetch<{ ok: true }>(`/api/holidays/overrides/${id}`, {
    method: 'DELETE',
  });
}

// calendar (merged)
export async function fetchHolidayCalendar(
  country: string,
  year: number,
): Promise<HolidayCalendarPayload> {
  return jsonFetch<HolidayCalendarPayload>(
    `/api/holidays?country=${encodeURIComponent(country)}&year=${year}`,
  );
}

// lu_countries 룩업 — 국가 picker 옵션 소스
export interface CountryLookupOption {
  code: string;
  name_ko: string | null;
  name_en: string | null;
}

export async function fetchLookupCountries(): Promise<CountryLookupOption[]> {
  return jsonFetch<CountryLookupOption[]>('/api/holidays/lookup/countries');
}
