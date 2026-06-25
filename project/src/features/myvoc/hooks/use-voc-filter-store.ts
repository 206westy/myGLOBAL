'use client';

import { create } from 'zustand';
import type { PeriodKey } from '../lib/filters';

interface VocFilterStore {
  countryCode: string | null;
  businessTypeCode: string | null;
  customerCode: string | null;
  customerLineCode: string | null;
  meetingTypes: string[];
  period: PeriodKey;
  setCountryCode: (v: string | null) => void;
  setBusinessTypeCode: (v: string | null) => void;
  setCustomerCode: (v: string | null) => void;
  setCustomerLineCode: (v: string | null) => void;
  setMeetingTypes: (v: string[]) => void;
  setPeriod: (v: PeriodKey) => void;
  clearAll: () => void;
}

export const useVocFilterStore = create<VocFilterStore>((set) => ({
  countryCode: null,
  businessTypeCode: null,
  customerCode: null,
  customerLineCode: null,
  meetingTypes: [],
  period: 'all',
  setCountryCode: (v) =>
    set({ countryCode: v, businessTypeCode: null, customerCode: null, customerLineCode: null }),
  setBusinessTypeCode: (v) =>
    set({ businessTypeCode: v, customerCode: null, customerLineCode: null }),
  setCustomerCode: (v) =>
    set({ customerCode: v, customerLineCode: null }),
  setCustomerLineCode: (v) =>
    set({ customerLineCode: v }),
  setMeetingTypes: (v) => set({ meetingTypes: v }),
  setPeriod: (v) => set({ period: v }),
  clearAll: () =>
    set({
      countryCode: null,
      businessTypeCode: null,
      customerCode: null,
      customerLineCode: null,
      meetingTypes: [],
      period: 'all',
    }),
}));
