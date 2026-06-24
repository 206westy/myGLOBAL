'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WORKSPACE_APPS, WORKSPACE_APPS_SORTED } from '../constants/app-registry';

interface Props {
  tabIcon: React.ComponentType<{ className?: string }>;
  tabLabel: string;
}

export function WorkspaceNavPopover({ tabIcon: Icon, tabLabel }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isActive = pathname.startsWith('/workspace');

  // 현재 진입한 앱 (외부 앱은 pathname 매칭 대상 X)
  const activeApp = WORKSPACE_APPS.find(
    (a) => !a.external && a.href !== '/workspace' && pathname.startsWith(a.href),
  );
  void activeApp; // 추후 활성 앱 표기에 사용

  function handleMouseEnter() {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    setOpen(true);
  }

  function handleMouseLeave() {
    leaveTimer.current = setTimeout(() => setOpen(false), 120);
  }

  return (
    <div
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* 탭 버튼 */}
      <button
        onClick={() => router.push('/workspace')}
        className={cn(
          'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.78rem] font-medium transition-colors duration-150',
          isActive
            ? 'bg-primary/10 text-primary font-semibold'
            : 'text-muted-foreground hover:bg-surface-container-low/60 hover:text-foreground',
        )}
      >
        <Icon className="h-3.5 w-3.5" />
        {tabLabel}
      </button>

      {/* 드롭다운 */}
      {open && (
        <div
          className={cn(
            'absolute left-0 top-full z-50 mt-2 w-64 rounded-xl border border-outline-variant/30 bg-card shadow-lg',
            'animate-in fade-in-0 zoom-in-95 duration-100',
          )}
        >
          <div className="p-2">
            <p className="px-2 pb-1 pt-1 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace 앱
            </p>
            {WORKSPACE_APPS_SORTED.map((app) => {
              const AppIcon = app.icon;
              const isAppActive = !app.external && pathname.startsWith(app.href);

              const itemBody = (
                <>
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white',
                      app.color,
                    )}
                  >
                    <AppIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[0.82rem] font-semibold leading-none">{app.name}</p>
                    <p className="mt-0.5 truncate text-[0.72rem] text-muted-foreground">
                      {app.description}
                    </p>
                  </div>
                  {isAppActive && (
                    <span className="ml-auto shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[0.6rem] font-semibold text-primary">
                      사용 중
                    </span>
                  )}
                  {app.external && (
                    <ExternalLink className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                </>
              );

              const itemCls = cn(
                'flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors',
                isAppActive
                  ? 'bg-primary-fixed text-on-primary-fixed-variant'
                  : 'hover:bg-surface-container-low text-foreground',
              );

              return app.external ? (
                <a
                  key={app.id}
                  href={app.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className={itemCls}
                >
                  {itemBody}
                </a>
              ) : (
                <Link
                  key={app.id}
                  href={app.href}
                  onClick={() => setOpen(false)}
                  className={itemCls}
                >
                  {itemBody}
                </Link>
              );
            })}
          </div>

          {/* 허브 링크 */}
          <div className="border-t border-outline-variant/20 p-2">
            <Link
              href="/workspace"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center rounded-lg py-1.5 text-[0.75rem] text-muted-foreground hover:bg-surface-container-low hover:text-foreground transition-colors"
            >
              모든 앱 보기 →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
