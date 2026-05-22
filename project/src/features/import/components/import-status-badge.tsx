'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Database,
} from 'lucide-react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useImportStatus } from '../hooks/use-import-status';

function formatYM(ym: string): string {
  return `${Number(ym.slice(4, 6))}월`;
}

type Tone = {
  Icon: typeof Database;
  label: string;
  sub: string;
  tooltip: string;
  iconBox: string;
  dot: string;
  ring: string;
};

export function ImportStatusBadge() {
  const { status, previousMonthYM, lastImportAt, dueDay, hasPrevMonthData } =
    useImportStatus();

  const prevLabel = formatYM(previousMonthYM);

  const tone: Tone = (() => {
    switch (status) {
      case 'ok':
        return {
          Icon: CheckCircle2,
          label: '데이터 최신 상태',
          sub: lastImportAt
            ? `${prevLabel} 데이터 · ${format(lastImportAt, 'M/d HH:mm', { locale: ko })} 적재`
            : `${prevLabel} 데이터 적재 완료`,
          tooltip: lastImportAt
            ? `${prevLabel} 데이터 임포트 완료 · ${format(lastImportAt, 'M월 d일 a h시 mm분', { locale: ko })}`
            : `${prevLabel} 데이터 임포트 완료`,
          iconBox:
            'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
          dot: 'bg-emerald-500',
          ring: 'hover:border-emerald-500/30',
        };
      case 'upcoming':
        return {
          Icon: Clock,
          label: '데이터 적재 예정',
          sub: `${prevLabel} 데이터 · 매월 ${dueDay}일 자동`,
          tooltip: `매월 ${dueDay}일에 ${prevLabel} 데이터를 자동 임포트합니다`,
          iconBox: 'bg-primary-fixed text-primary',
          dot: 'bg-primary',
          ring: 'hover:border-primary/30',
        };
      case 'overdue':
        return {
          Icon: AlertTriangle,
          label: '데이터 업데이트 필요',
          sub: hasPrevMonthData
            ? `${prevLabel} 임포트 기록 없음`
            : `${prevLabel} 데이터 미적재`,
          tooltip: hasPrevMonthData
            ? `${prevLabel} 데이터는 있지만 이번 달 임포트 기록이 없습니다. 클릭하여 임포트 페이지로 이동`
            : `${prevLabel} 데이터가 적재되지 않았습니다. 클릭하여 임포트 페이지로 이동`,
          iconBox: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
          dot: 'bg-amber-500',
          ring: 'hover:border-amber-500/40',
        };
      case 'loading':
      default:
        return {
          Icon: Database,
          label: '데이터 상태 확인 중',
          sub: '잠시만 기다려 주세요',
          tooltip: '데이터 임포트 상태 확인 중',
          iconBox: 'bg-muted text-muted-foreground',
          dot: 'bg-muted-foreground/40',
          ring: '',
        };
    }
  })();

  const interactive = status === 'overdue';
  const { Icon, label, sub, tooltip, iconBox, dot, ring } = tone;

  const body = (
    <>
      <div className="relative shrink-0">
        <div
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-xl',
            'transition-all duration-300 ease-out',
            iconBox,
            interactive && 'group-hover:scale-[1.04]',
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={2.25} />
        </div>
        <span
          aria-hidden
          className={cn(
            'absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-card',
            dot,
            status === 'overdue' && 'animate-pulse',
          )}
        />
      </div>

      <div className="flex min-w-0 flex-col leading-tight">
        <span className="font-headline text-[0.82rem] font-semibold tracking-tight text-card-foreground">
          {label}
        </span>
        <span className="mt-0.5 truncate text-[0.7rem] text-muted-foreground">
          {sub}
        </span>
      </div>

      {interactive && (
        <ArrowUpRight
          className={cn(
            'ml-1 h-4 w-4 shrink-0 text-muted-foreground/70',
            'transition-all duration-200 ease-out',
            'group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
            'group-hover:text-amber-600 dark:group-hover:text-amber-400',
          )}
        />
      )}
    </>
  );

  const cardClass = cn(
    'group relative flex items-center gap-3 rounded-2xl border border-outline-variant/30 bg-card/90 backdrop-blur-md',
    'pl-2.5 pr-3.5 py-2.5',
    'shadow-[0px_8px_24px_rgba(25,28,30,0.06)]',
    'transition-all duration-300 ease-out',
    ring,
    interactive &&
      'hover:-translate-y-0.5 hover:shadow-[0px_16px_32px_rgba(95,58,221,0.12)]',
    interactive &&
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2',
  );

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut', delay: 0.5 }}
            className="fixed bottom-16 left-6 z-30"
          >
            {interactive ? (
              <Link
                href="/admin/import"
                aria-label={`${label} — ${sub}`}
                className={cardClass}
              >
                {body}
              </Link>
            ) : (
              <div aria-label={label} className={cardClass}>
                {body}
              </div>
            )}
          </motion.div>
        </TooltipTrigger>
        <TooltipContent side="top" align="start" className="max-w-[320px]">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
