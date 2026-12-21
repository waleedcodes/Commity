'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import { formatNumber } from '@/app/utils/helpers';

const SAMPLE_HANDLES = ['waleedcodes', 'farhanashrafdev', 'antfu', 'torvalds', 'sindresorhus'];

export default function HeroSearch({ stats, isLoading }) {
  const [query, setQuery] = useState('');
  const router = useRouter();

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = query.trim().replace(/^@/, '');
    if (cleaned) {
      router.push(`/profile/${encodeURIComponent(cleaned)}`);
    }
  };

  const metrics = [
    {
      label: 'Indexed developers',
      value: isLoading ? '—' : stats?.indexedDevelopers ? Number(stats.indexedDevelopers).toLocaleString() : '—',
    },
    {
      label: 'Repositories tracked',
      value: isLoading ? '—' : stats?.totalRepositories ? formatNumber(stats.totalRepositories) : '—',
    },
    {
      label: 'Contributions analyzed',
      value: isLoading ? '—' : stats?.totalContributions ? formatNumber(stats.totalContributions) : '—',
    },
    {
      label: 'Ranking threshold',
      value: '70+ followers',
    },
  ];

  return (
    <section className="relative border-b border-border overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-hairline-grid opacity-30 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16 sm:pt-24 sm:pb-20">
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-mono text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>GitHub GraphQL · Anti-spam regional rankings</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.08]">
            Developer activity, verified directly from GitHub.
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
            Inspect 365-day public and private contribution breakdowns, compare engineers side-by-side, and browse ranked regional cohorts filtered against automated commit spam.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 max-w-lg pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="GitHub username (e.g. waleedcodes)"
                aria-label="GitHub username"
                className="w-full h-10 pl-9 pr-3 rounded-md border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground font-mono focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
            >
              <span>Inspect</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span>Try:</span>
            {SAMPLE_HANDLES.map((handle) => (
              <Link
                key={handle}
                href={`/profile/${handle}`}
                className="font-mono text-foreground/80 hover:text-foreground underline decoration-border hover:decoration-foreground underline-offset-4 transition-colors"
              >
                @{handle}
              </Link>
            ))}
          </div>
        </div>

        {/* Hairline metric strip */}
        <div className="mt-14 grid grid-cols-2 md:grid-cols-4 border border-border rounded-lg bg-card divide-y md:divide-y-0 md:divide-x divide-border overflow-hidden">
          {metrics.map((m) => (
            <div key={m.label} className="px-4 py-4 flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {m.label}
              </span>
              <span className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-foreground">
                {m.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
