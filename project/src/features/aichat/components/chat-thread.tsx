'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { ChatMessage } from '../lib/types';
import { ChatMessageItem } from './chat-message';

// 메시지 스크롤 영역 + 새 토큰마다 하단 자동 스크롤.
export function ChatThread({
  messages,
  onPickSuggestion,
  streaming,
  status,
  emptyState,
  className,
}: {
  messages: ChatMessage[];
  onPickSuggestion: (q: string) => void;
  streaming?: boolean;
  status?: string | null;
  emptyState?: ReactNode;
  className?: string;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastContent = messages[messages.length - 1]?.content;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, lastContent]);

  if (messages.length === 0 && emptyState) {
    return <div className={className}>{emptyState}</div>;
  }

  return (
    <div className={className}>
      <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
        {messages.map((m) => (
          <ChatMessageItem
            key={m.id}
            message={m}
            onPickSuggestion={onPickSuggestion}
            streaming={streaming}
            status={status}
          />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
