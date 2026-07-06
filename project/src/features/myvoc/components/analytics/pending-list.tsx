'use client';

import type { VocMeeting } from '../../lib/types';

export type PendingMeeting = VocMeeting & { daysElapsed: number };

export function elapsedBadgeClass(days: number) {
  if (days >= 30) return 'bg-red-100 text-red-700';
  if (days >= 7) return 'bg-yellow-100 text-yellow-700';
  return 'bg-blue-50 text-blue-600';
}

export function PendingList({
  items,
  className,
}: {
  items: PendingMeeting[];
  className?: string;
}) {
  return (
    <div className={className ?? 'space-y-2'}>
      {items.map((m) => (
        <div
          key={m.id}
          className="flex items-center gap-3 rounded-lg border border-outline-variant/20 px-3 py-2 hover:bg-surface-container-low"
        >
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{m.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {m.customer_name ?? m.customer_code ?? '—'} · {m.meeting_date}
            </p>
          </div>
          <span
            className={`shrink-0 text-xs font-semibold px-2 py-1 rounded-full ${elapsedBadgeClass(m.daysElapsed)}`}
          >
            {m.daysElapsed}일 경과
          </span>
        </div>
      ))}
    </div>
  );
}
