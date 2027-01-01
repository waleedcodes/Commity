'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';

const INTENSITY_CLASSES = [
  'bg-secondary/80 border-border/40',
  'bg-emerald-500/25 border-emerald-500/30',
  'bg-emerald-500/50 border-emerald-500/40',
  'bg-emerald-500/75 border-emerald-500/60',
  'bg-emerald-500 border-emerald-400',
];

function getLevel(count, maxCount) {
  if (!count || count <= 0) return 0;
  if (maxCount <= 4) return Math.min(4, count);
  const ratio = count / maxCount;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.75) return 3;
  return 4;
}

export default function ContributionHeatmap({ calendar = [], signals = null }) {
  const { weeks, maxCount, activeDays } = useMemo(() => {
    const days = Array.isArray(calendar) ? calendar : [];
    const grouped = [];
    let max = 0;
    let active = 0;

    for (const d of days) {
      const c = d?.contributionCount ?? d?.count ?? 0;
      if (c > 0) active += 1;
      if (c > max) max = c;
    }

    for (let i = 0; i < days.length; i += 7) {
      grouped.push(days.slice(i, i + 7));
    }

    return { weeks: grouped, maxCount: max, activeDays: active };
  }, [calendar]);

  if (!weeks || weeks.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-5 text-xs text-muted-foreground font-mono">
        365-day contribution calendar will appear once synced.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-foreground">365-day activity heatmap</h2>
          <p className="text-xs text-muted-foreground font-mono tabular-nums">
            {activeDays} active days
            {signals?.activeWeeks ? ` · ${signals.activeWeeks}/${signals.totalWeeks} active weeks` : ''}
            {signals?.peakDay?.count ? ` · Peak ${signals.peakDay.count} on ${signals.peakDay.date}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
          <span>Less</span>
          {INTENSITY_CLASSES.map((cls, idx) => (
            <span key={idx} className={cn('h-2.5 w-2.5 rounded-[2px] border', cls)} />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-[3px] min-w-max">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-[3px]">
              {week.map((day, dIdx) => {
                const count = day?.contributionCount ?? day?.count ?? 0;
                const dateLabel = day?.date ? String(day.date).slice(0, 10) : '';
                const level = getLevel(count, maxCount);
                return (
                  <div
                    key={dateLabel || `${wIdx}-${dIdx}`}
                    title={`${dateLabel}: ${count} contributions`}
                    className={cn(
                      'h-2.5 w-2.5 rounded-[2px] border transition-transform hover:scale-125',
                      INTENSITY_CLASSES[level]
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
