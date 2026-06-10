'use client';

import { useQuery } from '@tanstack/react-query';
import { format, startOfMonth, subMonths } from 'date-fns';
import { fetchImportStatus } from '../api';

export const IMPORT_DUE_DAY = 4;

export type ImportStatus = 'loading' | 'ok' | 'overdue' | 'upcoming';

export interface ImportStatusResult {
  status: ImportStatus;
  previousMonthYM: string;
  hasPrevMonthData: boolean;
  lastImportAt: Date | null;
  dueDay: number;
  isBeforeDue: boolean;
}

export function useImportStatus(): ImportStatusResult {
  const now = new Date();
  const currentMonthStart = startOfMonth(now);
  const previousMonthYM = format(subMonths(currentMonthStart, 1), 'yyyyMM');
  const currentMonthYM = format(currentMonthStart, 'yyyyMM');
  const isBeforeDue = now.getDate() < IMPORT_DUE_DAY;

  const query = useQuery({
    queryKey: ['import', 'status', currentMonthYM],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { hasPrevMonthData, lastImportAt } = await fetchImportStatus(
        previousMonthYM,
        currentMonthStart.toISOString(),
      );
      return {
        hasPrevMonthData,
        lastImportAt: lastImportAt ? new Date(lastImportAt) : null,
      };
    },
  });

  if (query.isLoading || !query.data) {
    return {
      status: 'loading',
      previousMonthYM,
      hasPrevMonthData: false,
      lastImportAt: null,
      dueDay: IMPORT_DUE_DAY,
      isBeforeDue,
    };
  }

  const { hasPrevMonthData, lastImportAt } = query.data;
  const importedThisCycle = hasPrevMonthData && lastImportAt !== null;

  let status: ImportStatus;
  if (importedThisCycle) status = 'ok';
  else if (isBeforeDue) status = 'upcoming';
  else status = 'overdue';

  return {
    status,
    previousMonthYM,
    hasPrevMonthData,
    lastImportAt,
    dueDay: IMPORT_DUE_DAY,
    isBeforeDue,
  };
}
