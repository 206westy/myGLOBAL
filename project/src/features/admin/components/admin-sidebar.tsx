'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MyGlobalMark } from '@/features/dashboard/components/shared/my-global-mark';
import { ADMIN_NAV_SECTIONS, type AdminNavItem } from '../constants/nav';

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-outline-variant/30 bg-card">
      {/* Brand — matches ContentHeader row 1 (h-14) */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-outline-variant/30 px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <MyGlobalMark size={26} />
          <span className="font-headline text-[0.95rem] font-bold tracking-tight text-foreground">
            my<span className="text-primary">GLOBAL</span>
          </span>
        </Link>
        <span className="rounded-md bg-primary-fixed px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider text-on-primary-fixed-variant">
          Admin
        </span>
      </div>

      {/* Nav sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {ADMIN_NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <p className="px-3 pb-1 pt-1 text-[0.63rem] font-semibold uppercase tracking-wider text-muted-foreground">
              {section.title}
            </p>
            {section.items.map((item) => (
              <AdminNavLink key={item.href} item={item} pathname={pathname} />
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="shrink-0 border-t border-outline-variant/30 px-3 py-3">
        <Link
          href="/dashboard"
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-[0.82rem] text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">대시보드로</span>
        </Link>
      </div>
    </aside>
  );
}

function AdminNavLink({ item, pathname }: { item: AdminNavItem; pathname: string }) {
  const Icon = item.icon;
  const isActive = pathname === item.href;
  return (
    <Link
      href={item.href}
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left transition-colors duration-150',
        isActive
          ? 'bg-primary-fixed font-semibold text-on-primary-fixed-variant'
          : 'text-muted-foreground hover:bg-surface-container-low hover:text-foreground'
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate text-[0.82rem]">{item.label}</span>
    </Link>
  );
}
