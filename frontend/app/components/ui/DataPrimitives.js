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
