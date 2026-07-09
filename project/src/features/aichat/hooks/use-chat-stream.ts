'use client';

import { useCallback, useRef, useState } from 'react';
import { streamRag } from '../api';
import { createTokenThrottle } from '../lib/stream-throttle';
import type { ChatSource, RagContextEvent } from '../lib/types';
import { useChatStore } from './use-chat-store';

function sourcesFromContext(evt: RagContextEvent): ChatSource[] {
  const ctx = evt.data.llm_context;
  if (!ctx) return [];
  const web = (ctx.web_search_sources ?? []).map((s, i) => ({
    index: i + 1,
    title: s.title,
    url: s.url,
    kind: 'web' as const,
  }));
  const docs = (ctx.retrieved_docs ?? []).map((s, i) => ({
    index: web.length + i + 1,
    title: s.title,
    url: s.url,
    kind: 'doc' as const,
  }));
  return [...web, ...docs];
}

// send(convId, query) 오케스트레이션: 낙관적 user 메시지 → 스트리밍 assistant →
// throttle 로 속도 제어 → suggestions/context 반영 → persist. 플로팅·페이지 공용.
export function useChatStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(async (convId: string, query: string) => {
    const q = query.trim();
    if (!q) return;

    const store = useChatStore.getState();
    // 히스토리: 현재 대화의 기존(완료) 메시지들
    const conv = store.conversations.find((c) => c.id === convId);
    const history = (conv?.messages ?? [])
      .filter((m) => !m.pending && m.content)
      .map((m) => ({ role: m.role, content: m.content }));

    store.addUserMessage(convId, q);
    const msgId = store.startAssistantMessage(convId);

    const throttle = createTokenThrottle((chunk) => {
      useChatStore.getState().appendAssistant(convId, msgId, chunk);
    });

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setStatus('Thinking…');

    let suggestions: string[] | undefined;
    let sources: ChatSource[] | undefined;
    let finalContent: string | undefined;

    try {
      for await (const evt of streamRag(
        { query: q, conversationId: convId, history },
        controller.signal,
      )) {
        switch (evt.type) {
          case 'response':
            setStatus(null);
            throttle.push(evt.data);
            break;
          case 'thought':
          case 'tool_selection':
            if (typeof evt.data === 'string') setStatus(evt.data);
            break;
          case 'suggestions':
            suggestions = evt.data;
            break;
          case 'context':
            finalContent = evt.data.ai_response || finalContent;
            sources = sourcesFromContext(evt);
            break;
          case 'complete':
            break;
          default:
            break;
        }
      }
      await throttle.done();
      useChatStore
        .getState()
        .finishAssistant(convId, msgId, { suggestions, sources, content: finalContent });
    } catch (e) {
      throttle.cancel();
      const message = e instanceof Error ? e.message : 'Response stream error';
      if (message !== 'The user aborted a request.' && !controller.signal.aborted) {
        useChatStore.getState().failAssistant(convId, msgId, message);
      } else {
        useChatStore.getState().finishAssistant(convId, msgId);
      }
    } finally {
      setIsStreaming(false);
      setStatus(null);
      abortRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { send, stop, isStreaming, status };
}
