'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type LandingCardData } from '../constants/cards';

interface LandingCardProps {
  card: LandingCardData;
  className?: string;
}

export function LandingCard({ card, className }: LandingCardProps) {
  const Icon = card.icon;

  return (
    <Link
      href={card.href}
      className={cn(
        'group relative flex flex-col gap-5 rounded-[1.5rem] border border-outline-variant/30 bg-card p-8',
        'shadow-[0px_12px_32px_rgba(25,28,30,0.06)]',
        'transition-[transform,border-color,box-shadow] duration-300 ease-out',
        'hover:-translate-y-1 hover:border-primary/30',
        'hover:shadow-[0px_24px_48px_rgba(95,58,221,0.18)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2',
        'active:scale-[0.99]',
        className
      )}
    >
      {/* Hover affordance — pinned top-right so the footer stays clean */}
      <ArrowUpRight
        className={cn(
          'absolute right-6 top-6 h-4 w-4 text-muted-foreground opacity-0',
          'transition-[opacity,transform,color] duration-200 ease-out',
          'group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
          'group-hover:text-primary'
        )}
      />

      {/* Icon box — primary-fixed background (#E6DEFF) */}
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-xl',
          'bg-primary-fixed text-primary',
          'transition-[transform,background-color] duration-300 ease-out',
          'group-hover:bg-primary/20 group-hover:scale-[1.04]'
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2">
        <h2 className="font-headline text-xl font-bold tracking-tight text-balance text-card-foreground">
          {card.title}
        </h2>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          {card.subtitle}
        </p>
      </div>

      {/* Footer: per-product chips — fixed-height row keeps the three cards on the same baseline */}
      <div className="flex min-h-[3.25rem] flex-wrap content-start gap-1.5">
        {card.tags.map((tag) => (
          <span
            key={tag}
            className={cn(
              'inline-flex h-fit items-center rounded-md px-2 py-1',
              'text-[0.7rem] font-semibold tracking-wide whitespace-nowrap',
              'bg-primary-fixed text-on-primary-fixed-variant'
            )}
          >
            {tag}
          </span>
        ))}
      </div>
    </Link>
  );
}
