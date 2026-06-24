'use client';

import type {
  BusinessTrip,
  BusinessTripInput,
  PersonnelPickerOption,
} from './lib/types';

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { 'content-type': 'application/json' };

export async function createBusinessTrip(
  input: BusinessTripInput,
): Promise<BusinessTrip> {
  return jsonFetch<BusinessTrip>('/api/business-trips', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function fetchPersonnelPicker(): Promise<PersonnelPickerOption[]> {
  return jsonFetch<PersonnelPickerOption[]>('/api/business-trips/personnel-picker');
}
