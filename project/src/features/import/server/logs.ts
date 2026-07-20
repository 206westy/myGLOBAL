import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type { ImportLogEntry } from '../lib/types';

// BE 계층: import_logs / equipment_monthly_metrics 조회를 여기서만 소유한다.

const MONTHLY_TCODE = 'ZCSR0150';

export async function listImportLogs(limit = 20): Promise<ImportLogEntry[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('import_logs')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as ImportLogEntry[];
}

export interface ImportStatusData {
  hasPrevMonthData: boolean;
  lastImportAt: string | null;
}

// 전월 메트릭 존재 여부 + 이번 사이클 최신 완료 임포트 시각.
export async function getImportStatusData(
  previousMonthYM: string,
  sinceISO: string,
): Promise<ImportStatusData> {
  const supabase = createServiceClient();
  const [metricsRes, logRes] = await Promise.all([
    supabase
      .schema('raw')
      .from('equipment_monthly_metrics')
      .select('id', { head: true, count: 'exact' })
      .eq('year_month', previousMonthYM),
    supabase
      .from('import_logs')
      .select('started_at, completed_at')
      .eq('tcode', MONTHLY_TCODE)
      .eq('status', 'completed')
      .gte('started_at', sinceISO)
      .order('started_at', { ascending: false })
      .limit(1),
  ]);

  if (metricsRes.error) throw metricsRes.error;
  if (logRes.error) throw logRes.error;

  const hasPrevMonthData = (metricsRes.count ?? 0) > 0;
  const logRow = logRes.data?.[0];
  const lastImportAt = logRow?.completed_at ?? logRow?.started_at ?? null;

  return { hasPrevMonthData, lastImportAt };
}
