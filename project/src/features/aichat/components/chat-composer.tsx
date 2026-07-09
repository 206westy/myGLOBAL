'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Square, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

// 실제 프리뷰 composer: 입력행(focus 시 흰 배경+primary ring) + 원형 전송 + 하단 disclaimer·단축키.
export function ChatComposer({
  onSubmit,
  onStop,
  streaming,
  placeholder = 'Message myBOT…',
  autoFocus,
  showFooter = true,
}: {
  onSubmit: (text: string) => void;
  onStop?: () => void;
  streaming?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  showFooter?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [draft]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const q = draft.trim();
    if (!q || streaming) return;
    onSubmit(q);
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const canSend = !!draft.trim() && !streaming;

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex items-end gap-2.5 rounded-2xl border border-transparent bg-surface-container-low py-3 pl-[18px] pr-3 transition-all focus-within:border-primary focus-within:bg-card focus-within:shadow-[0_0_0_4px_rgba(95,58,221,0.08)]">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          autoFocus={autoFocus}
          placeholder={placeholder}
          className="max-h-[120px] flex-1 resize-none bg-transparent py-1.5 text-sm leading-6 text-foreground placeholder:text-outline-variant outline-none"
        />
        {streaming && onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Square className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Send"
            disabled={!canSend}
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all',
              canSend
                ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                : 'bg-muted text-outline-variant',
            )}
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        )}
      </div>

      {showFooter && (
        <div className="mt-2.5 flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 text-xs text-on-surface-variant">
            <Info className="h-3 w-3" />
            AI responses may need verification
          </span>
          <span className="flex gap-3.5 text-xs text-on-surface-variant">
            <span>
              <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px]">⏎</kbd> Send
            </span>
            <span>
              <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px]">⇧⏎</kbd> New line
            </span>
          </span>
        </div>
      )}
    </form>
  );
}
