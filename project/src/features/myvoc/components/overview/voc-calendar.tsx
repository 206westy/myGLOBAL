'use client';

import { useState, useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addMonths,
  subMonths,
  isSameDay,
  isToday,
} from 'date-fns';
import { ko } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isCompleted, STATUS_CLASS, CALENDAR_LEGEND, type SeriesInfo } from '../../lib/status';
import type { VocMeeting } from '../../lib/types';
import { useHolidayCalendar } from '../../hooks/use-holiday-calendar';

interface Props {
  meetings: VocMeeting[];
  seriesMap: Map<string, SeriesInfo>;
  current: Date;
  onMonthChange: (date: Date) => void;
  holidayCountry: string;
  onSelectDay: (meetings: VocMeeting[]) => void;
  onSelectMeeting: (m: VocMeeting) => void;
}

export function VocCalendar({ meetings, seriesMap, current, onMonthChange, holidayCountry, onSelectDay, onSelectMeeting }: Props) {
  const [calendarFilter, setCalendarFilter] = useState<string[]>([]);

  const monthStart = startOfMonth(current);
  const days       = eachDayOfInterval({ start: monthStart, end: endOfMonth(current) });
  const startPad   = getDay(monthStart);

  const { data: holidayData } = useHolidayCalendar(holidayCountry, current.getFullYear());
  const holidayMap = useMemo(
    () => new Map((holidayData?.holidays ?? []).map((h) => [h.date, h])),
    [holidayData],
  );

  const meetingsOnDay = (d: Date) => {
    const dayStr = format(d, 'yyyy-MM-dd');
    const all = meetings.filter((m) => m.meeting_date?.slice(0, 10) === dayStr);
    if (calendarFilter.length === 0) return all;
    const allowed = new Set(
      CALENDAR_LEGEND.filter((l) => calendarFilter.includes(l.label)).flatMap((l) => l.statuses),
    );
    return all.filter((m) => allowed.has(m.status));
  };

  function handleDayClick(d: Date) {
    const dm = meetingsOnDay(d);
    if (dm.length === 1) onSelectMeeting(dm[0]);
    else if (dm.length > 1) onSelectDay(dm);
  }

  const dayTextColor = (day: Date, isHoliday: boolean) => {
    const dow = getDay(day);
    if (isHoliday || dow === 0) return 'text-red-600';
    if (dow === 6) return 'text-blue-600';
    return 'text-foreground';
  };

  return (
    <div className="rounded-xl border border-outline-variant/30 bg-card p-4 shadow-sm">
      {/* 헤더 */}
      <div className="mb-3 flex items-center justify-center gap-2">
        <button
          onClick={() => onMonthChange(subMonths(current, 1))}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-outline-variant/30 hover:bg-surface-container-low"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h3 className="text-base font-semibold text-foreground min-w-[8rem] text-center">
          {format(current, 'yyyy년 M월', { locale: ko })}
        </h3>
        <button
          onClick={() => onMonthChange(addMonths(current, 1))}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-outline-variant/30 hover:bg-surface-container-low"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 범례 필터 */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-outline-variant/20 pb-3">
        <span className="text-xs font-medium text-muted-foreground">상태</span>
        {CALENDAR_LEGEND.map((s) => {
          const active = calendarFilter.includes(s.label);
          const dimmed = calendarFilter.length > 0 && !active;
          return (
            <button
              key={s.label}
              onClick={() =>
                setCalendarFilter((prev) =>
                  prev.includes(s.label)
                    ? prev.filter((l) => l !== s.label)
                    : [...prev, s.label],
                )
              }
              className={cn('flex items-center gap-1.5 transition-opacity', dimmed && 'opacity-40')}
            >
              <span
                className={cn(
                  'h-3.5 w-3.5 rounded',
                  s.swatch,
                  active && 'ring-2 ring-offset-1 ring-foreground/30',
                )}
              />
              <span className={cn('text-xs', active ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 요일 헤더 */}
      <div className="grid grid-cols-7 mb-2">
        {['일', '월', '화', '수', '목', '금', '토'].map((d, i) => (
          <div
            key={d}
            className={cn(
              'py-2 text-center text-xs font-semibold',
              i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-muted-foreground',
            )}
          >
            {d}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: startPad }).map((_, i) => <div key={`p${i}`} />)}
        {days.map((day) => {
          const dm = meetingsOnDay(day);
          const today = isToday(day);
          const holiday = holidayMap.get(format(day, 'yyyy-MM-dd'));
          return (
            <button
              key={day.toISOString()}
              onClick={() => handleDayClick(day)}
              className={cn(
                'min-h-[72px] rounded-lg border p-1 text-left text-sm transition-colors',
                today
                  ? 'bg-primary/10 border-primary/40'
                  : 'border-outline-variant/20 bg-card hover:bg-surface-container-low',
              )}
            >
              <span
                className={cn(
                  'text-xs font-medium',
                  today ? 'text-primary font-bold' : dayTextColor(day, !!holiday),
                )}
              >
                {format(day, 'd')}
              </span>
              {holiday && (
                <div className="truncate text-[10px] font-medium text-red-600" title={holiday.name}>
                  {holiday.name}
                </div>
              )}
              <div className="mt-1 space-y-0.5">
                {dm.slice(0, 3).map((m) => {
                  const si = seriesMap.get(m.id);
                  return (
                    <div
                      key={m.id}
                      title={m.title}
                      className={cn(
                        'truncate rounded px-1 py-0.5 text-xs font-medium',
                        STATUS_CLASS[m.status] ?? 'bg-muted text-muted-foreground',
                        si && 'ring-1 ring-primary/30',
                      )}
                    >
                      {si ? `${si.seq}차 ` : ''}{m.title}
                    </div>
                  );
                })}
                {dm.length > 3 && (
                  <span className="text-xs text-muted-foreground">+{dm.length - 3}건</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
