import 'server-only';

// Supabase/PostgREST 에러는 Error 인스턴스가 아닌 plain object({message,code,...})라
// e instanceof Error 만으로는 원인이 가려진다. message 프로퍼티를 직접 끌어낸다.
export function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    return String((e as { message: unknown }).message);
  }
  return fallback;
}
