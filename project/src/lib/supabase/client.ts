'use client';

import { createClient } from '@supabase/supabase-js';

const URL_PRIMARY = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const URL_FALLBACK = process.env.NEXT_PUBLIC_SUPABASE_URL_FALLBACK;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// 첫 호출 시 PRIMARY 를 핑해보고, 실패하면 FALLBACK 으로 전환.
// 한 번 결정되면 세션 동안 그 URL 을 계속 사용 (캐싱).
let resolved: Promise<string> | null = null;

async function probe(url: string, timeoutMs = 2000): Promise<boolean> {
  try {
    await fetch(`${url}/auth/v1/health`, { signal: AbortSignal.timeout(timeoutMs) });
    // 응답이 오면 (status 무관) 서버 도달 가능 → OK
    return true;
  } catch {
    return false;
  }
}

function resolveBase(): Promise<string> {
  if (resolved) return resolved;
  resolved = (async () => {
    if (await probe(URL_PRIMARY)) {
      console.info('[supabase] using primary:', URL_PRIMARY);
      return URL_PRIMARY;
    }
    if (URL_FALLBACK && (await probe(URL_FALLBACK))) {
      console.warn('[supabase] primary unreachable, using fallback:', URL_FALLBACK);
      return URL_FALLBACK;
    }
    console.error('[supabase] both URLs unreachable; defaulting to primary (calls will fail)');
    return URL_PRIMARY;
  })();
  return resolved;
}

const supabaseFetch: typeof fetch = async (input, init) => {
  const base = await resolveBase();
  let finalInput: RequestInfo | URL = input;

  if (base !== URL_PRIMARY) {
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (urlStr.startsWith(URL_PRIMARY)) {
      const swapped = urlStr.replace(URL_PRIMARY, base);
      finalInput =
        typeof input === 'string' || input instanceof URL
          ? swapped
          : new Request(swapped, input);
    }
  }

  return fetch(finalInput, init);
};

export const supabase = createClient(URL_PRIMARY, ANON, {
  global: { fetch: supabaseFetch },
});
