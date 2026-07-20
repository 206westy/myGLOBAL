'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchBusinessTypes, fetchCustomers, fetchCustomerLines } from '../api';

const STALE_5M = 5 * 60_000;

export function useBusinessTypes() {
  return useQuery({
    queryKey: ['lu_business_types'],
    queryFn: fetchBusinessTypes,
    staleTime: STALE_5M,
  });
}

export function useCustomers() {
  return useQuery({
    queryKey: ['lu_customers'],
    queryFn: fetchCustomers,
    staleTime: STALE_5M,
  });
}

export function useCustomerLines() {
  return useQuery({
    queryKey: ['lu_customer_lines'],
    queryFn: fetchCustomerLines,
    staleTime: STALE_5M,
  });
}
