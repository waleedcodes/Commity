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

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card/50 px-6 py-12 text-center space-y-2.5">
      {Icon && (
        <div className="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground">
          <Icon className="w-4 h-4" />
        </div>
      )}
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      {description && (
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">{description}</p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function LoadingRows({ count = 6 }) {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between px-4 py-3 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-4 w-6 rounded bg-secondary animate-pulse" />
            <div className="h-8 w-8 rounded-full bg-secondary animate-pulse shrink-0" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 rounded bg-secondary animate-pulse" />
              <div className="h-2.5 w-20 rounded bg-secondary animate-pulse" />
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden sm:block h-3.5 w-16 rounded bg-secondary animate-pulse" />
            <div className="h-3.5 w-14 rounded bg-secondary animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
