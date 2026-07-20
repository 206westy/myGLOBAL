'use client';

import { useQuery } from '@tanstack/react-query';
import {
  fetchEquipmentCountries,
  fetchEquipmentBusinessTypes,
  fetchEquipmentCustomers,
  fetchEquipmentCustomerLines,
} from '../api';

const STALE_5M = 5 * 60_000;

/** 국가 목록 — equipment에 실제 데이터가 있는 국가만 */
export function useEquipmentCountries() {
  return useQuery({
    queryKey: ['eq-cascade', 'countries'],
    queryFn: fetchEquipmentCountries,
    staleTime: STALE_5M,
  });
}

/** 선택 국가에 속한 Business Type */
export function useEquipmentBusinessTypes(countryCode: string | null) {
  return useQuery({
    queryKey: ['eq-cascade', 'bt', countryCode],
    queryFn: () => fetchEquipmentBusinessTypes(countryCode!),
    enabled: !!countryCode,
    staleTime: STALE_5M,
  });
}

/** 선택 국가 + BT에 속한 고객사 */
export function useEquipmentCustomers(countryCode: string | null, btCode: string | null) {
  return useQuery({
    queryKey: ['eq-cascade', 'customers', countryCode, btCode],
    queryFn: () => fetchEquipmentCustomers(countryCode!, btCode!),
    enabled: !!countryCode && !!btCode,
    staleTime: STALE_5M,
  });
}

/** 선택 국가 + BT + 고객사에 속한 Customer Line */
export function useEquipmentCustomerLines(
  countryCode: string | null,
  btCode: string | null,
  customerCode: string | null,
) {
  return useQuery({
    queryKey: ['eq-cascade', 'lines', countryCode, btCode, customerCode],
    queryFn: () => fetchEquipmentCustomerLines(countryCode!, btCode!, customerCode!),
    enabled: !!countryCode && !!btCode && !!customerCode,
    staleTime: STALE_5M,
  });
}
