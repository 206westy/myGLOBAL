'use client';

import { create } from 'zustand';

interface VocFilterStore {
  countryCode: string | null;
  businessTypeCode: string | null;
  customerCode: string | null;
  customerLineCode: string | null;
  meetingTypes: string[];
  setCountryCode: (v: string | null) => void;
  setBusinessTypeCode: (v: string | null) => void;
  setCustomerCode: (v: string | null) => void;
  setCustomerLineCode: (v: string | null) => void;
  setMeetingTypes: (v: string[]) => void;
  clearAll: () => void;
}

export const useVocFilterStore = create<VocFilterStore>((set) => ({
  countryCode: null,
  businessTypeCode: null,
  customerCode: null,
  customerLineCode: null,
  meetingTypes: [],
  setCountryCode: (v) =>
    set({ countryCode: v, businessTypeCode: null, customerCode: null, customerLineCode: null }),
  setBusinessTypeCode: (v) =>
    set({ businessTypeCode: v, customerCode: null, customerLineCode: null }),
  setCustomerCode: (v) =>
    set({ customerCode: v, customerLineCode: null }),
  setCustomerLineCode: (v) =>
    set({ customerLineCode: v }),
  setMeetingTypes: (v) => set({ meetingTypes: v }),
  clearAll: () =>
    set({ countryCode: null, businessTypeCode: null, customerCode: null, customerLineCode: null, meetingTypes: [] }),
}));
