'use client';

import { useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WORKSPACE_APPS_SORTED, type WorkspaceApp } from '../constants/app-registry';

function AppCard({ app }: { app: WorkspaceApp }) {
  const router = useRouter();
  const Icon = app.icon;

  const handleClick = () => {
    if (app.external) {
      window.open(app.href, '_blank', 'noopener,noreferrer');
    } else {
      router.push(app.href);
    }
  };

  return (
    <button
      onClick={handleClick}
      className={cn(
        'group relative flex flex-col gap-4 rounded-2xl border border-outline-variant/30 bg-card p-6 text-left shadow-sm',
        'transition-all duration-200 hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5',
      )}
    >
      {/* 외부 링크 표시 */}
      {app.external && (
        <span className="absolute right-4 top-4 text-muted-foreground transition-colors group-hover:text-primary">
          <ExternalLink className="h-4 w-4" />
        </span>
      )}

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
          Choose an app to get started
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {WORKSPACE_APPS_SORTED.map((app) => (
          <AppCard key={app.id} app={app} />
        ))}
      </div>
    </div>
  );
}
