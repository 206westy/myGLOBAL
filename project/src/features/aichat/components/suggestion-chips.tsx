'use client';

import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

// 실제 프리뷰의 추천질문 행 리스트(.sg). 칩이 아니라 outline 행, hover 시 primary-fixed.
export function SuggestionChips({
  suggestions,
  onPick,
  disabled,
  className,
}: {
  suggestions: string[];
  onPick: (q: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  if (!suggestions?.length) return null;
  return (
    <div className={cn('mt-3 flex flex-col gap-1.5', className)}>
      {suggestions.map((s) => (
        <button
          key={s}
          type="button"
          disabled={disabled}
          onClick={() => onPick(s)}
          className="group flex items-center justify-between gap-3 rounded-xl border border-outline-variant px-4 py-3 text-left text-sm text-foreground transition-colors hover:border-primary hover:bg-primary-fixed disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="min-w-0 truncate">{s}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-outline-variant transition-colors group-hover:text-primary" />
        </button>
      ))}
    </div>
  );
}
