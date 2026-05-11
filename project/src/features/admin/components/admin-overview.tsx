'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ADMIN_NAV_SECTIONS } from '../constants/nav';

export function AdminOverview() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6">
      <header className="space-y-1">
        <h1 className="font-headline text-2xl font-bold tracking-tight">관리자 도구</h1>
        <p className="text-sm text-muted-foreground">
          데이터 임포트, 마스터 관리, 분석 도구를 한 곳에서 관리합니다.
        </p>
      </header>

      {ADMIN_NAV_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-[0.63rem] font-semibold uppercase tracking-wider text-muted-foreground">
            {section.title}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group relative flex h-full flex-col gap-3 rounded-2xl border border-outline-variant/30 bg-card p-5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_6px_24px_rgba(95,58,221,0.08)]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-fixed text-on-primary-fixed-variant">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-headline text-base font-semibold tracking-tight text-foreground">
                      {item.label}
                    </h3>
                    <p className="text-xs text-muted-foreground">{item.description}</p>
                  </div>
                  <ArrowRight className="absolute right-4 top-5 h-4 w-4 text-muted-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
