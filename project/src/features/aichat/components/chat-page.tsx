'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ChatComposer } from './chat-composer';
import { ChatHistorySidebar } from './chat-history-sidebar';
import { ChatThread } from './chat-thread';
import { SuggestionChips } from './suggestion-chips';
import { useChatStore } from '../hooks/use-chat-store';
import { useChatStream } from '../hooks/use-chat-stream';

const SEED_SUGGESTIONS = [
  "What's the common cause of this month's alerts?",
  'SEC-X2L Source call history — last 12 months',
  'Find the Joint Board replacement SOP',
];

export function ChatPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { conversations, activeId, createConversation, selectConversation, deleteConversation } =
    useChatStore();
  const { send, stop, isStreaming, status } = useChatStream();

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  const consumedQuery = useRef(false);
  useEffect(() => {
    if (!mounted || consumedQuery.current) return;
    const q = searchParams.get('q');
    if (!q) return;
    consumedQuery.current = true;
    const id = createConversation();
    void send(id, q);
    router.replace('/aichat');
  }, [mounted, searchParams, createConversation, send, router]);

  const handleSubmit = (text: string) => {
    const id = active?.id ?? createConversation();
    void send(id, text);
  };

  if (!mounted) return null;

  const hasMessages = (active?.messages.length ?? 0) > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className="flex h-screen overflow-hidden bg-card"
    >
      <ChatHistorySidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={selectConversation}
        onNew={createConversation}
        onDelete={deleteConversation}
        onBack={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {hasMessages ? (
          <>
            <ChatThread
              className="flex-1 overflow-y-auto"
              messages={active?.messages ?? []}
              onPickSuggestion={handleSubmit}
              streaming={isStreaming}
              status={status}
            />
            <div className="shrink-0 px-4 pb-6 pt-3">
              <div className="mx-auto max-w-3xl">
                <ChatComposer onSubmit={handleSubmit} onStop={stop} streaming={isStreaming} autoFocus />
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6">
            <div className="w-full max-w-2xl">
              <div className="mb-1 text-center font-headline text-2xl font-bold leading-tight tracking-tight text-foreground">
                How can I <span className="text-primary">help?</span>
              </div>
              <div className="mb-9 text-center text-sm text-on-surface-variant">
                Ask about internal docs, equipment data, and KPIs.
              </div>
              <ChatComposer onSubmit={handleSubmit} streaming={isStreaming} autoFocus />
              <SuggestionChips
                suggestions={SEED_SUGGESTIONS}
                onPick={handleSubmit}
                disabled={isStreaming}
                className="mx-auto max-w-[420px]"
              />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
