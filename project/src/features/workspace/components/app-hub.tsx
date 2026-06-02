'use client';

import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { WORKSPACE_APPS, type WorkspaceApp } from '../constants/app-registry';

function AppCard({ app }: { app: WorkspaceApp }) {
  const router = useRouter();
  const Icon = app.icon;

  return (
    <button
      onClick={() => router.push(app.href)}
      className={cn(
        'group flex flex-col gap-4 rounded-2xl border border-outline-variant/30 bg-card p-6 text-left shadow-sm',
        'transition-all duration-200 hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5',
      )}
    >
      {/* 아이콘 */}
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-sm',
          app.color,
        )}
      >
        <Icon className="h-6 w-6" />
      </div>

      {/* 이름 + 설명 */}
      <div>
        <h3 className="font-headline text-base font-bold text-foreground group-hover:text-primary transition-colors">
          {app.name}
        </h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{app.description}</p>
      </div>

      {/* 태그 */}
      {app.tags && app.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {app.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

export function AppHub() {
  return (
    <div className="space-y-6 p-6">
      <header>
        <h1 className="font-headline text-2xl font-bold text-foreground">Workspace</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          업무별 앱을 선택해 시작하세요
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {WORKSPACE_APPS.map((app) => (
          <AppCard key={app.id} app={app} />
        ))}
      </div>
    </div>
  );
}
