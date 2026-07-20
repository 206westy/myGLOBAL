// 'YYYY-MM' 월 선택값 ↔ API date 파라미터 변환.
// agg RPC 는 month(매월 1일) 컬럼 비교, orders 는 work_start_date(일 단위) 비교라
// from 은 월초, to 는 월말로 변환해야 두 API 모두 해당 월 전체를 포함한다.

export const monthToDateFrom = (m: string | null): string | null => (m ? `${m}-01` : null);

export const monthToDateTo = (m: string | null): string | null => {
  if (!m) return null;
  const [y, mm] = m.split('-').map(Number);
  const lastDay = new Date(y, mm, 0).getDate();
  return `${m}-${String(lastDay).padStart(2, '0')}`;
};
