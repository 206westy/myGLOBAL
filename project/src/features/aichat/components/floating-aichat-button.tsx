'use client';

import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, SquarePen, History, X } from 'lucide-react';
import { useChatStore } from '../hooks/use-chat-store';
import { useChatStream } from '../hooks/use-chat-stream';
import { ChatComposer } from './chat-composer';
import { ChatThread } from './chat-thread';
import { SuggestionChips } from './suggestion-chips';

const SEED_SUGGESTIONS = [
  "What's the common cause of this month's alerts?",
  'SEC-X2L Source call history — last 12 months',
  'Find the Joint Board replacement SOP',
];

// Bottom-right FAB → half-page (50vw) slide-in panel. Available across all tabs.
// Collapsed to a circle (robot icon); label expands on hover only.
export function FloatingAiChatButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { conversations, createConversation } = useChatStore();
  const { send, stop, isStreaming, status } = useChatStream();

  const convIdRef = useRef<string | null>(null);
  const [convId, setConvId] = useState<string | null>(null);

  const conv = useMemo(
    () => conversations.find((c) => c.id === convId) ?? null,
    [conversations, convId],
  );
  const messages = conv?.messages ?? [];

  const submit = (text: string) => {
    let id = convIdRef.current;
    if (!id) {
      id = createConversation();
      convIdRef.current = id;
      setConvId(id);
    }
    void send(id, text);
  };

  const newChat = () => {
    convIdRef.current = null;
    setConvId(null);
  };

  return (
    <>
      {/* FAB — collapsed circle, label expands on hover. Hidden when open. */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => setOpen(true)}
            aria-label="Ask myBOT"
            className="group fixed bottom-8 right-8 z-40 flex h-14 items-center rounded-full bg-primary px-4 text-primary-foreground shadow-[0_12px_28px_rgba(95,58,221,0.40),0_2px_6px_rgba(95,58,221,0.20)] transition-colors hover:bg-primary-container"
          >
            <Bot className="h-6 w-6 shrink-0" />
            <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold opacity-0 transition-all duration-300 group-hover:ml-2.5 group-hover:max-w-[220px] group-hover:opacity-100">
              Ask myBOT
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            {/* Scrim */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-[rgba(25,28,30,0.18)]"
            />

            {/* Panel — 50vw slide-in */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="myBOT AI Chat"
              className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-outline-variant bg-card shadow-[-24px_0_48px_rgba(25,28,30,0.10)] sm:w-[50vw] sm:min-w-[480px]"
            >
              {/* Header */}
              <div className="flex shrink-0 items-center gap-3 border-b border-outline-variant px-6 py-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Bot className="h-[18px] w-[18px]" />
                </div>
                <div className="flex-1">
                  <div className="font-headline text-sm font-bold leading-tight tracking-tight text-foreground">
                    myBOT
                  </div>
                  <div className="mt-0.5 text-xs text-on-surface-variant">
                    CIP · S/O · SOP data connected
                  </div>
                </div>
                <div className="flex gap-1">
                  <HeaderButton title="New chat" onClick={newChat}>
                    <SquarePen className="h-[18px] w-[18px]" />
                  </HeaderButton>
                  <HeaderButton title="Full history" onClick={() => router.push('/aichat')}>
                    <History className="h-[18px] w-[18px]" />
                  </HeaderButton>
                  <HeaderButton title="Close" onClick={() => setOpen(false)}>
                    <X className="h-[18px] w-[18px]" />
                  </HeaderButton>
                </div>
              </div>

              {/* Body: welcome or thread */}
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-8 py-12 text-center sm:px-16">
                  <div className="mb-2 font-headline text-2xl font-bold leading-tight tracking-tight text-foreground">
                    How can I <span className="text-primary">help?</span>
                  </div>
                  <div className="mb-8 text-sm text-on-surface-variant">
                    Ask about internal docs, equipment data, and KPIs.
                  </div>
                  <SuggestionChips
                    suggestions={SEED_SUGGESTIONS}
                    onPick={submit}
                    disabled={isStreaming}
                    className="mt-0 w-full max-w-[420px]"
                  />
                </div>
              ) : (
                <ChatThread
                  className="flex-1 overflow-y-auto"
                  messages={messages}
                  onPickSuggestion={submit}
                  streaming={isStreaming}
                  status={status}
                />
              )}

              {/* Composer */}
              <div className="shrink-0 px-8 pb-7 pt-4 sm:px-16">
                <ChatComposer
                  onSubmit={submit}
                  onStop={stop}
                  streaming={isStreaming}
                  placeholder={messages.length ? 'Ask a follow-up…' : 'Message myBOT…'}
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function HeaderButton({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-foreground"
    >
      {children}
    </button>
  );
}
