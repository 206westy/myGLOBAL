'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import {
  assignLanes,
  currentPercent,
  groupByName,
  positionPercent,
  tripDays,
  widthPercent,
  yearRangeMs,
} from '../../lib/gantt-utils';
import { countryColor } from '../../lib/country-colors';
import type { BusinessTrip } from '../../lib/types';

interface Props {
  trips: BusinessTrip[];
  yearFrom: number;
  yearTo: number;
}

const BAR_HEIGHT = 22;
const LANE_GAP = 4;
const ROW_VPAD = 6;
const NAME_COL_WIDTH = 160;

export function BusinessTripsGantt({ trips, yearFrom, yearTo }: Props) {
  const range = useMemo(() => yearRangeMs(yearFrom, yearTo), [yearFrom, yearTo]);
  const grouped = useMemo(() => groupByName(trips), [trips]);
  const todayPct = useMemo(
    () => currentPercent(range.start, range.totalDays),
    [range],
  );

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = yearFrom; y <= yearTo; y += 1) arr.push(y);
    return arr;
  }, [yearFrom, yearTo]);

  if (trips.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-outline-variant/40 bg-card p-12 text-center text-sm text-muted-foreground">
        No trips in the selected period.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-outline-variant/30 bg-card">
      <div className="min-w-[900px]">
        {/* Year headers */}
        <div className="sticky top-0 z-30 flex border-b border-outline-variant/40 bg-card/95 backdrop-blur">
          <div
            className="shrink-0 border-r border-outline-variant/30 px-4 py-2 text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground"
            style={{ width: NAME_COL_WIDTH }}
          >
            Engineer
          </div>
          <div className="relative flex flex-1">
            {years.map((year) => {
              const widthPct = ((1 / years.length) * 100).toFixed(4);
              return (
                <div
                  key={year}
                  className="border-r border-dashed border-outline-variant/40 py-2 text-center text-xs font-semibold text-foreground last:border-r-0"
                  style={{ width: `${widthPct}%`, flexShrink: 0 }}
                >
                  {year}
                </div>
              );
            })}
            {/* 오늘 표시선 (today 가 범위 내일 때만) */}
            {todayPct > 0 && todayPct < 100 && (
              <div
                className="pointer-events-none absolute top-0 z-20 h-full w-px bg-destructive"
                style={{ left: `${todayPct}%` }}
                aria-label="Today"
              />
            )}
          </div>
        </div>

        {/* Person rows */}
        <div>
          {grouped.map(({ name, trips: personTrips }, rowIndex) => {
            // 범위 내 보이는 것만 레인 할당
            const visible = personTrips.filter((t) => {
              const sy = Number(t.start_date.slice(0, 4));
              const ey = Number(t.end_date.slice(0, 4));
              return !(ey < yearFrom || sy > yearTo);
            });
            if (visible.length === 0) return null;
            const { laneByTripId, numLanes } = assignLanes(visible);
            const rowHeight =
              numLanes * BAR_HEIGHT + (numLanes - 1) * LANE_GAP + ROW_VPAD * 2;
            const sourceCountry = personTrips[0]?.source_country_code;
            const accent = countryColor(sourceCountry);

            return (
              <div
                key={name}
                className={cn(
                  'flex items-stretch border-b border-outline-variant/20 last:border-b-0',
                  rowIndex % 2 === 0 ? 'bg-card' : 'bg-surface-container-low/40',
                )}
              >
                {/* Name col */}
                <div
                  className="flex shrink-0 items-center border-r border-outline-variant/30 px-4"
                  style={{ width: NAME_COL_WIDTH }}
                >
                  <div
                    className="w-full truncate rounded px-2 py-1 text-xs font-semibold text-foreground"
                    style={{
                      backgroundColor: `${accent}1A`,
                      borderLeft: `3px solid ${accent}`,
                    }}
                    title={name}
                  >
                    {name}
                  </div>
                </div>

                {/* Timeline */}
                <div
                  className="relative flex-1"
                  style={{ height: rowHeight }}
                >
                  {personTrips.map((trip) => {
                    const sy = Number(trip.start_date.slice(0, 4));
                    const ey = Number(trip.end_date.slice(0, 4));
                    if (ey < yearFrom || sy > yearTo) return null;
                    const left = positionPercent(
                      trip.start_date,
                      range.start,
                      range.totalDays,
                    );
                    const width = widthPercent(
                      trip.start_date,
                      trip.end_date,
                      range.totalDays,
                    );
                    const bg = countryColor(trip.target_country_code);
                    const lane = laneByTripId.get(trip.id) ?? 0;
                    const top = ROW_VPAD + lane * (BAR_HEIGHT + LANE_GAP);
                    const isSmall = width < 5;
                    return (
                      <div
                        key={trip.id}
                        className="group absolute"
                        style={{
                          left: `${left}%`,
                          width: `${width}%`,
                          top,
                          height: BAR_HEIGHT,
                        }}
                      >
                        <div
                          className="relative h-full cursor-default rounded transition-opacity group-hover:opacity-85"
                          style={{ backgroundColor: bg }}
                        >
                          {!isSmall && (
                            <div className="flex h-full items-center justify-center px-1">
                              <span className="truncate text-[10px] font-semibold text-white">
                                {trip.target_country_code}
                                {trip.target_branch && trip.target_branch.length > 0
                                  ? ` · ${trip.target_branch.join('/')}`
                                  : ''}
                              </span>
                            </div>
                          )}
                          {/* Tooltip */}
                          <div
                            className={cn(
                              'pointer-events-none absolute left-1/2 z-50 hidden -translate-x-1/2 whitespace-nowrap group-hover:block',
                              rowIndex < 5 ? 'top-full mt-2' : 'bottom-full mb-2',
                            )}
                          >
                            <div
                              className="rounded-lg border bg-popover p-3 text-xs shadow-xl"
                              style={{ borderColor: bg }}
                            >
                              <div
                                className="mb-1.5 text-sm font-bold"
                                style={{ color: bg }}
                              >
                                {name}
                              </div>
                              <div className="space-y-1 text-foreground">
                                <div className="font-semibold">
                                  {trip.source_country_code ?? '?'}
                                  {trip.source_branch && trip.source_branch.length > 0
                                    ? `(${trip.source_branch.join(',')})`
                                    : ''}{' '}
                                  →{' '}
                                  {trip.target_country_code ?? '?'}
                                  {trip.target_branch && trip.target_branch.length > 0
                                    ? `(${trip.target_branch.join(',')})`
                                    : ''}
                                </div>
                                {trip.company && (
                                  <div>
                                    <span className="text-muted-foreground">Company:</span>{' '}
                                    {trip.company}
                                  </div>
                                )}
                                {trip.level != null && (
                                  <div>
                                    <span className="text-muted-foreground">Level:</span>{' '}
                                    {trip.level}
                                  </div>
                                )}
                                {trip.model_name && trip.model_name.length > 0 && (
                                  <div>
                                    <span className="text-muted-foreground">Model:</span>{' '}
                                    {trip.model_name.join(', ')}
                                  </div>
                                )}
                                {trip.gsr_no && (
                                  <div>
                                    <span className="text-muted-foreground">GSR:</span>{' '}
                                    {trip.gsr_no}
                                  </div>
                                )}
                                <div className="pt-1 text-muted-foreground">
                                  {trip.start_date} ~ {trip.end_date}
                                </div>
                                <div className="font-semibold" style={{ color: bg }}>
                                  {tripDays(trip.start_date, trip.end_date)} days
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                        {isSmall && trip.target_country_code && (
                          <div className="pointer-events-none absolute left-full top-1/2 ml-1 -translate-y-1/2 whitespace-nowrap text-[10px] font-semibold text-foreground">
                            {trip.target_country_code}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
