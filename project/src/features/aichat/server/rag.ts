import { CHAT_DEFAULTS } from '../constants/chat-config';
import type { RagRequest } from '../lib/types';

// BE (tier 3): mybot RAG API 로 서버-투-서버 호출.
// mybot 응답 CORS 는 streamlit 오리진만 허용하므로 브라우저 직접호출은 불가 →
// 이 모듈이 서버에서 호출하고 업스트림 SSE 스트림을 그대로 반환한다.

const MYBOT_API_URL = process.env.MYBOT_API_URL;

function historyToString(history: RagRequest['history']): string {
  // mybot 은 chat_history_str 을 문자열로 받는다. 빈 히스토리는 "[]".
  if (!history?.length) return '[]';
  return JSON.stringify(history.map((m) => ({ role: m.role, content: m.content })));
}

export async function streamRag(input: RagRequest): Promise<ReadableStream<Uint8Array>> {
  if (!MYBOT_API_URL) {
    throw new Error('MYBOT_API_URL environment variable is not set.');
  }

  const form = new FormData();
  form.append('query', input.query);
  form.append('chat_history_str', historyToString(input.history));
  form.append('chat_mode', CHAT_DEFAULTS.chat_mode);
  form.append('answer_language', CHAT_DEFAULTS.answer_language);
  form.append('llm_model', CHAT_DEFAULTS.llm_model);
  form.append('auto_model', String(CHAT_DEFAULTS.auto_model));
  form.append('format_preference', CHAT_DEFAULTS.format_preference);
  form.append('deep_search', String(CHAT_DEFAULTS.deep_search));
  form.append('conversation_id', input.conversationId);

  const res = await fetch(`${MYBOT_API_URL}/api/rag`, {
    method: 'POST',
    body: form,
    headers: { accept: 'text/event-stream' },
    // Next fetch 캐시 방지 (스트리밍)
    cache: 'no-store',
  });

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new Error(`mybot request failed (${res.status}) ${detail}`.trim());
  }

  return res.body;
}
