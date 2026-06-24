// 국가 코드 → 색상 매핑. 간트 막대 / 국가 라벨 색상에 사용.
// 매핑에 없는 국가는 fallback 회색.

export const COUNTRY_COLORS: Record<string, string> = {
  US:   '#3b82f6', // blue
  IE:   '#10b981', // green
  JP:   '#eab308', // yellow
  CN:   '#ef4444', // red
  TW:   '#a855f7', // purple
  KR:   '#14b8a6', // teal
  SG:   '#f97316', // orange
  PT:   '#ec4899', // pink
  DE:   '#0ea5e9', // sky
  FR:   '#8b5cf6', // violet
  GB:   '#06b6d4', // cyan
  CA:   '#84cc16', // lime
  MX:   '#f59e0b', // amber
  IN:   '#d97706', // amber-dark
  AU:   '#22c55e', // green-light
  PSKH: '#f97316', // orange (legacy)
};

const FALLBACK = '#64748b'; // slate-500

export function countryColor(code: string | null | undefined): string {
  if (!code) return FALLBACK;
  return COUNTRY_COLORS[code.toUpperCase()] ?? FALLBACK;
}
