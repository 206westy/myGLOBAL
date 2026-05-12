'use client';

import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, MessagesSquare, ArrowUp, Paperclip } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FloatingAiChatButton() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 입력 줄 수에 맞춰 textarea 자동 높이 조절 (max ~4줄)
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [draft]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const q = draft.trim();
    if (!q) return;
    // 실제 챗 백엔드 연결 전 — 입력만 비워둠. 후속 PR 에서 send 로 교체.
    setDraft('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <>
      {/* Toggle button (bottom-right) */}
      <button
        type="button"
        aria-label={open ? 'AI Chat 닫기' : 'AI Chat 열기'}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full',
          'bg-primary text-primary-foreground shadow-[0_8px_24px_rgba(95,58,221,0.35)]',
          'transition-all duration-200 hover:scale-105 hover:shadow-[0_12px_32px_rgba(95,58,221,0.45)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.span
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <X className="h-5 w-5" />
            </motion.span>
          ) : (
            <motion.span
              key="open"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Plus className="h-6 w-6" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Floating chat panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            role="dialog"
            aria-modal="false"
            aria-label="AI Chat"
            className={cn(
              'fixed bottom-24 right-6 z-40 flex h-[min(560px,calc(100vh-8rem))] w-[min(400px,calc(100vw-3rem))] flex-col',
              'rounded-2xl border border-outline-variant/40 bg-card shadow-[0_16px_48px_rgba(0,0,0,0.18)]',
              'overflow-hidden',
            )}
          >
            {/* Header */}
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-outline-variant/30 px-4">
              <MessagesSquare className="h-4 w-4 text-primary" />
              <h2 className="font-headline text-sm font-semibold tracking-tight text-foreground">
                myBOT
              </h2>
              <span className="ml-auto text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                Beta
              </span>
            </div>

            {/* Messages area — empty state for now */}
            <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-fixed text-primary">
                <MessagesSquare className="h-5 w-5" />
              </div>
              <p className="font-headline text-sm font-semibold text-foreground">
                무엇을 도와드릴까요?
              </p>
              <p className="text-xs text-muted-foreground">
                내부 문서·설비 데이터·KPI 에 대해 자연어로 물어보세요.
                <br />
                <span className="text-[0.65rem]">실제 챗 응답은 다음 마일스톤에 연결됩니다.</span>
              </p>
            </div>

            {/* Input footer */}
            <form
              onSubmit={submit}
              className="shrink-0 border-t border-outline-variant/30 bg-card p-3"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-outline-variant/40 bg-surface-container-low/60 px-2 py-1.5 transition-colors focus-within:border-primary/50 focus-within:bg-card">
                <button
                  type="button"
                  aria-label="첨부"
                  title="첨부 (준비 중)"
                  disabled
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground/60 transition-colors hover:bg-surface-container-low hover:text-foreground disabled:cursor-not-allowed"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                </button>
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKeyDown}
                  rows={1}
                  placeholder="Ask myBOT anything..."
                  className="max-h-[120px] flex-1 resize-none bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none"
                />
                <button
                  type="submit"
                  aria-label="전송"
                  disabled={!draft.trim()}
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all',
                    draft.trim()
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-surface-container-low text-muted-foreground/60',
                  )}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[0.6rem] text-muted-foreground/60">
                Enter ↵ 전송 · Shift + Enter 줄바꿈
              </p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
