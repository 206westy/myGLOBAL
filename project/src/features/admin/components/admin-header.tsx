'use client';

import { usePathname } from 'next/navigation';
import { findAdminNavItem } from '../constants/nav';

export function AdminHeader() {
  const pathname = usePathname();
  const current = findAdminNavItem(pathname);
  const pageTitle = current?.label ?? '관리자';
  const isOverview = pathname === '/admin';

  return (
    <div className="shrink-0 border-b border-outline-variant/30 bg-card">
      <div className="flex h-14 items-center justify-between px-7">
        <div className="flex items-baseline gap-2">
          <span className="text-[0.78rem] font-medium text-muted-foreground">Admin</span>
          {!isOverview && (
            <>
              <span className="text-muted-foreground/50">/</span>
              <h1 className="font-headline text-[1.05rem] font-semibold tracking-tight text-foreground">
                {pageTitle}
              </h1>
            </>
          )}
          {isOverview && (
            <h1 className="font-headline text-[1.45rem] font-bold tracking-tight text-foreground">
              관리자
            </h1>
          )}
        </div>
      </div>
    </div>
  );
}
