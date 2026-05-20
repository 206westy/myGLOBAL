import { createClient } from '@supabase/supabase-js';

const URL_PRIMARY = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const URL_FALLBACK = process.env.NEXT_PUBLIC_SUPABASE_URL_FALLBACK;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// 서버 인스턴스도 동일한 fallback 패턴.
// createServiceClient() 가 매번 새 client 를 만들 수 있으니
// 결정된 base 는 모듈 스코프에 캐싱.
let resolved: Promise<string> | null = null;

async function probe(url: string, timeoutMs = 2000): Promise<boolean> {
  try {
    await fetch(`${url}/auth/v1/health`, { signal: AbortSignal.timeout(timeoutMs) });
    return true;
  } catch {
    return false;
  }
}

function resolveBase(): Promise<string> {
  if (resolved) return resolved;
  resolved = (async () => {
    if (await probe(URL_PRIMARY)) {
      console.info('[supabase:server] using primary:', URL_PRIMARY);
      return URL_PRIMARY;
    }
    if (URL_FALLBACK && (await probe(URL_FALLBACK))) {
      console.warn('[supabase:server] primary unreachable, using fallback:', URL_FALLBACK);
      return URL_FALLBACK;
    }
    console.error('[supabase:server] both URLs unreachable; defaulting to primary');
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

export function createServiceClient() {
  return createClient(URL_PRIMARY, SERVICE_KEY, {
    auth: { persistSession: false },
    global: { fetch: supabaseFetch },
  });
}
