'use client';

import { GraduationCap } from 'lucide-react';

export function MyLevelPlaceholder() {
  return (
    <div className="space-y-6 p-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-indigo-600" />
          <h1 className="font-headline text-2xl font-bold tracking-tight">myLEVEL</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Engineer Level, Education &amp; Career Platform
        </p>
      </header>

      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-outline-variant/40 bg-card p-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-600">
          <GraduationCap className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-foreground">Coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          엔지니어 레벨·교육·커리어 관리 기능이 이곳에 구현될 예정입니다.
        </p>
      </div>
    </div>
  );
}
