'use client';

import { Plus, MessageSquare, Trash2, ArrowLeft, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation } from '../lib/types';

// 좌측 히스토리. 플로팅·페이지 질문이 모두 여기에 축적된다.
// 로그인 도입 시 이 목록을 사용자별 서버 데이터로 교체(shape 동일).
export function ChatHistorySidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onBack,
}: {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onBack: () => void;
}) {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-outline-variant/30 bg-surface-container-low/40">
      <div className="flex items-center gap-2 border-b border-outline-variant/30 px-3 py-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-1.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Bot className="h-3.5 w-3.5" />
          </span>
          <span className="font-headline text-sm font-bold tracking-tight text-foreground">
            myBOT
          </span>
        </div>
      </div>
      <div className="p-3">
        <button
          type="button"
          onClick={onNew}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />New chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        <p className="px-2 py-2 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
          Recent
        </p>
        {conversations.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground/70">
            No conversations yet.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id}>
                <div
                  className={cn(
                    'group flex items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors',
                    c.id === activeId
                      ? 'bg-primary-fixed/60 text-primary'
                      : 'text-foreground/80 hover:bg-surface-container-low',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    <span className="truncate">{c.title}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete"
                    onClick={() => onDelete(c.id)}
                    className="shrink-0 rounded p-1 text-muted-foreground/50 opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
