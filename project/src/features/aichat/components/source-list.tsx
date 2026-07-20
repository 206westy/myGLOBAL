'use client';

import type { ChatSource } from '../lib/types';

// 실제 프리뷰 디자인: mono outline 칩. hover 시 primary. 클릭 시 원본 이동(url 있을 때).
export function SourceList({ sources }: { sources?: ChatSource[] }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {sources.map((s) => {
        const label = s.title || s.url || `${s.kind === 'web' ? 'Web' : 'Doc'} ${s.index}`;
        const cls =
          'rounded border border-outline-variant px-2 py-0.5 font-mono text-xs text-on-surface-variant transition-colors hover:border-primary hover:text-primary';
        return s.url ? (
          <a
            key={`${s.kind}-${s.index}`}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cls}
          >
            {label}
          </a>
        ) : (
          <span key={`${s.kind}-${s.index}`} className={cls}>
            {label}
          </span>
        );
      })}
    </div>
  );
}
