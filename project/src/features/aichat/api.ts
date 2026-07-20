'use client';

import type { RagEvent, RagRequest } from './lib/types';

// tier 1 (FE): BFF(/api/aichat) 만 호출. mybot 직접호출 X (CORS).
// mybot SSE 는 이중 프리픽스 "data: data: {json}" 로 오므로, 각 라인에서
// "data: " 를 반복 제거한 뒤 '{' 로 시작하면 JSON 이벤트로 파싱한다.

function parseSseLine(line: string): RagEvent | null {
  let s = line;
  // 앞쪽 "data:" 프리픽스를 (이중까지) 모두 벗긴다.
  while (/^data:\s?/.test(s)) s = s.replace(/^data:\s?/, '');
  s = s.trim();
  if (!s || s[0] !== '{') return null;
  try {
    return JSON.parse(s) as RagEvent;
  } catch {
    return null;
  }
}

// BFF 스트림을 열어 RagEvent 를 순서대로 yield 하는 async generator.
export async function* streamRag(
  input: RagRequest,
  signal?: AbortSignal,
): AsyncGenerator<RagEvent> {
  const res = await fetch('/api/aichat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  });

  if (!res.ok || !res.body) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) msg = body.error;
    } catch {
      /* 스트림 응답이면 json 파싱 실패 — 기본 메시지 유지 */
    }
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // 완성된 라인 단위로 처리. 마지막 조각은 buffer 에 남긴다.
      let nl: number;
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        const evt = parseSseLine(line);
        if (evt) yield evt;
      }
    }
    // flush 잔여
    const evt = parseSseLine(buffer);
    if (evt) yield evt;
  } finally {
    reader.releaseLock();
  }
}
