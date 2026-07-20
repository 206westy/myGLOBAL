import 'server-only';

import { createServiceClient } from '@/lib/supabase/server';
import type { ImportResetResult } from '../lib/types';

// BE 계층: D0 임포트 팩트 초기화. reset_import_data() RPC 만 호출한다.
// lu_* 룩업/D2 커스텀은 건드리지 않는다(RPC 가 보장).
export async function resetImportData(): Promise<ImportResetResult> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('reset_import_data');
  if (error) throw error;
  return data as ImportResetResult;
}
