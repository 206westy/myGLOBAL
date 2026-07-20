'use client';

import { Wrench } from 'lucide-react';

export function MyCipPlaceholder() {
  return (
    <div className="space-y-6 p-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Wrench className="h-5 w-5 text-fuchsia-600" />
          <h1 className="font-headline text-2xl font-bold tracking-tight">myCIP</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          AMS CIP &amp; Modify Item Management
        </p>
      </header>

      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-outline-variant/40 bg-card p-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-fuchsia-600/10 text-fuchsia-600">
          <Wrench className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-foreground">Coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          AMS CIP·Modify Item 관리 기능이 이곳에 구현될 예정입니다.
        </p>
      </div>
    </div>
  );
}
