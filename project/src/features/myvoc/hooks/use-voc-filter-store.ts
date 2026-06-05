'use client';

import { create } from 'zustand';

export type FilterArrayKey = 'businessTypes' | 'meetingTypes' | 'customerCodes' | 'customerLineCodes';

interface VocFilterStore {
  businessTypes: string[];
  meetingTypes: string[];
  customerCodes: string[];
  customerLineCodes: string[];
  setFilter: (key: FilterArrayKey, next: string[]) => void;
  clearAll: () => void;
}

export const useVocFilterStore = create<VocFilterStore>((set) => ({
  businessTypes: [],
  meetingTypes: [],
  customerCodes: [],
  customerLineCodes: [],
  setFilter: (key, next) => set({ [key]: next }),
  clearAll: () =>
    set({ businessTypes: [], meetingTypes: [], customerCodes: [], customerLineCodes: [] }),
}));
