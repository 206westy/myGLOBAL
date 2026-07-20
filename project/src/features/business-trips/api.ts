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

export async function fetchBusinessTrips(): Promise<BusinessTrip[]> {
  return jsonFetch<BusinessTrip[]>('/api/business-trips');
}

export async function createBusinessTrip(
  input: BusinessTripInput,
): Promise<BusinessTrip> {
  return jsonFetch<BusinessTrip>('/api/business-trips', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function updateBusinessTrip(
  id: string,
  input: Partial<BusinessTripInput>,
): Promise<BusinessTrip> {
  return jsonFetch<BusinessTrip>(`/api/business-trips/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
}

export async function deleteBusinessTrip(id: string): Promise<void> {
  await jsonFetch<{ ok: true }>(`/api/business-trips/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchPersonnelPicker(): Promise<PersonnelPickerOption[]> {
  return jsonFetch<PersonnelPickerOption[]>('/api/business-trips/personnel-picker');
}

export interface ModelLookupOption {
  name: string;
  business_type_code: string | null;
  series: string | null;
}

export async function fetchModelLookup(): Promise<ModelLookupOption[]> {
  return jsonFetch<ModelLookupOption[]>('/api/business-trips/model-lookup');
}
