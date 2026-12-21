'use client';

import { cn } from '@/lib/utils';

export function StatTile({ label, value, meta, className, accent = false }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-card p-4 flex flex-col gap-1',
        className
      )}
    >
      <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span
        className={cn(
          'text-2xl font-semibold tracking-tight tabular-nums font-mono',
          accent ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
        )}
      >
        {value}
      </span>
      {meta && (
        <span className="text-xs text-muted-foreground">{meta}</span>
      )}
    </div>
  );
}

export function SectionHeader({ kicker, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-end justify-between gap-4', className)}>
      <div className="space-y-1">
        {kicker && (
          <div className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {kicker}
          </div>
        )}
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-muted-foreground max-w-2xl">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function RankBadge({ rank, regionCode, className }) {
  if (!rank) {
    return (
      <span
        className={cn(
          'inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] font-medium border border-border bg-secondary/60 text-muted-foreground',
          className
        )}
      >
        Unranked
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] font-medium tabular-nums border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
        className
      )}
    >
      #{rank}
      {regionCode ? ` ${regionCode}` : ''}
    </span>
  );
}

