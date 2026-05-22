'use client';

import type { ComponentType } from 'react';
import { Construction } from 'lucide-react';

interface PlaceholderPanelProps {
  title: string;
  description: string;
  icon?: ComponentType<{ className?: string }>;
}

export function PlaceholderPanel({
  title,
  description,
  icon: Icon = Construction,
}: PlaceholderPanelProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </header>

      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-outline-variant/30 bg-card p-12 text-center shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-fixed text-on-primary-fixed-variant">
          <Icon className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <p className="font-headline text-base font-semibold text-foreground">준비 중입니다</p>
          <p className="text-xs text-muted-foreground">추후 업데이트 예정</p>
        </div>
      </div>
    </div>
  );
}
