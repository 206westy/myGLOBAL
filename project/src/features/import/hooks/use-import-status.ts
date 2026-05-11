'use client';

import { useQuery } from '@tanstack/react-query';
import { format, startOfMonth, subMonths } from 'date-fns';
import { supabase } from '@/lib/supabase/client';

export const IMPORT_DUE_DAY = 4;
const MONTHLY_TCODE = 'ZCSR0150';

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
      const [metricsRes, logRes] = await Promise.all([
        supabase
          .from('equipment_monthly_metrics')
          .select('id', { head: true, count: 'exact' })
          .eq('year_month', previousMonthYM),
        supabase
          .from('import_logs')
          .select('started_at, completed_at')
          .eq('tcode', MONTHLY_TCODE)
          .eq('status', 'completed')
          .gte('started_at', currentMonthStart.toISOString())
          .order('started_at', { ascending: false })
          .limit(1),
      ]);

      if (metricsRes.error) throw metricsRes.error;
      if (logRes.error) throw logRes.error;

      const hasPrevMonthData = (metricsRes.count ?? 0) > 0;
      const logRow = logRes.data?.[0];
      const lastImportAt = logRow?.completed_at
        ? new Date(logRow.completed_at)
        : logRow?.started_at
          ? new Date(logRow.started_at)
          : null;

      return { hasPrevMonthData, lastImportAt };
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
