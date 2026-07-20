'use client';

import { useRef, useCallback } from 'react';
import { Camera } from 'lucide-react';

export function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  const capture = useCallback(async () => {
    if (!cardRef.current) return;
    try {
      const { toPng } = await import('html-to-image');
      const url = await toPng(cardRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        filter: (node) =>
          !(node instanceof HTMLElement && node.dataset.captureHide === 'true'),
      });
      const a = document.createElement('a');
      a.download = `${title.split('—')[0].trim().replace(/[\\/:*?"<>|]/g, '')}.png`;
      a.href = url;
      a.click();
    } catch (e) {
      console.error('캡처 실패', e);
    }
  }, [title]);

  return (
    <div ref={cardRef} className="rounded-xl border border-outline-variant/30 bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-baseline gap-2 min-w-0">
          <h3 className="text-sm font-semibold text-foreground shrink-0">{title}</h3>
          {subtitle && <span className="text-xs text-muted-foreground truncate">{subtitle}</span>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-2" data-capture-hide="true">
          {action}
          <button
            onClick={capture}
            title="PNG로 저장"
            className="flex h-7 w-7 items-center justify-center rounded border border-outline-variant/30 text-muted-foreground hover:bg-surface-container-low hover:text-foreground"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ message = '데이터가 없습니다.' }: { message?: string }) {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
