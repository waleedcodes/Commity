// [Commity Phase 2: Implement] TopDevelopersSection.js
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { SectionHeader } from '../ui/DataPrimitives';
import { formatNumber } from '@/app/utils/helpers';

export default function TopDevelopersSection({ developers, isLoading }) {
  if (!isLoading && (!developers || developers.length === 0)) {
    return null;
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 space-y-6">
      <SectionHeader
        kicker="Highlights"
        title="Top verified contributors"
        description="Leading non-anomalous individual accounts ordered by total 365-day contributions."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-5 space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-secondary" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-28 rounded bg-secondary" />
                    <div className="h-3 w-20 rounded bg-secondary" />
                  </div>
                </div>
                <div className="h-10 rounded bg-secondary" />
              </div>
            ))
          : developers.slice(0, 3).map((dev, idx) => {
              const handle = dev.username || dev.login;
              const contribs = dev.totalContributions ?? dev.contributions ?? 0;
              return (
                <Link
                  key={handle}
                  href={`/profile/${handle}`}
                  className="group rounded-lg border border-border bg-card p-5 hover:border-ring transition-colors flex flex-col justify-between gap-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Image
                        src={dev.avatarUrl || dev.avatar || `https://github.com/${handle}.png?size=96`}
                        alt={handle}
                        width={40}
                        height={40}
                        unoptimized
                        className="h-10 w-10 rounded-full object-cover border border-border bg-secondary shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground truncate group-hover:underline underline-offset-4">
                          {dev.name || handle}
                        </div>
                        <div className="text-xs font-mono text-muted-foreground truncate">
                          @{handle}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-4 border-t border-border">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Contribs
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(contribs)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Followers
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(dev.followers || 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Repos
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {formatNumber(dev.publicRepos ?? dev.repos ?? 0)}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
      </div>
    </section>
  );
}
