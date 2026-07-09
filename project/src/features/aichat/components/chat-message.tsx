'use client';

import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatMessage } from '../lib/types';
import { AnswerMarkdown } from './answer-markdown';
import { SuggestionChips } from './suggestion-chips';
import { SourceList } from './source-list';

// Default user before login. Replaced with the real name (initials) once auth lands.
const DEFAULT_USER_NAME = 'You';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  const one = name.trim();
  return /^[A-Za-z]/.test(one) ? one.slice(0, 1).toUpperCase() : one.slice(0, 2);
}

// 벤치마크(ChatGPT·Claude·메신저형): 사용자=우측 정렬+이니셜 아바타, 봇=좌측 정렬+로봇 아이콘.
export function ChatMessageItem({
  message,
  onPickSuggestion,
  streaming,
  status,
}: {
  message: ChatMessage;
  onPickSuggestion: (q: string) => void;
  streaming?: boolean;
  status?: string | null;
}) {
  const isUser = message.role === 'user';
  const time = formatTime(message.createdAt);
  const empty = !message.content;

  if (isUser) {
    return (
      <div className="flex justify-end gap-2.5">
        <div className="flex max-w-[80%] flex-col items-end gap-1">
          <div className="rounded-2xl rounded-tr-sm bg-primary-fixed px-4 py-2.5 text-sm leading-6 text-foreground">
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
          {time && (
            <span className="px-1 text-xs text-on-surface-variant">
              {time}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
          {initials(DEFAULT_USER_NAME)}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Bot className="h-[18px] w-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        {empty && message.pending ? (
          <div className="flex items-center gap-2 pt-1.5">
            <TypingDots />
            {status && <span className="text-xs text-on-surface-variant">{status}</span>}
          </div>
        ) : (
          <div>
            <AnswerMarkdown content={message.content} />
            {message.pending && streaming && <TypingCaret />}
          </div>
        )}

        {!message.pending && (
          <>
            <SourceList sources={message.sources} />
            {(time || message.sources?.length) && (
              <div className="mt-2 flex gap-3 text-xs text-on-surface-variant">
                {time && <span>{time}</span>}
                {message.sources?.length ? (
                  <span>· {message.sources.length} sources</span>
                ) : null}
              </div>
            )}
            <SuggestionChips
              suggestions={message.suggestions ?? []}
              onPick={onPickSuggestion}
              disabled={streaming}
            />
          </>
        )}
      </div>
    </div>
  );
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '';
  }
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-on-surface-variant/50"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function TypingCaret() {
  return (
    <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary/70 align-middle" />
  );
}
