// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeftRight, Share2, Check, ArrowRight, GitCompareArrows } from 'lucide-react';
import { useCompareUsers } from '../hooks/useAnalytics';
import { SectionHeader, EmptyState } from '../components/ui/DataPrimitives';
import { formatNumber } from '../utils/helpers';
import { cn } from '@/lib/utils';

const PRESETS = [
  ['waleedcodes', 'farhanashrafdev'],
  ['antfu', 'yyx990803'],
  ['torvalds', 'sindresorhus'],
];

function MetricComparisonRow({ label, aVal, bVal }) {
  const numA = Number(aVal) || 0;
  const numB = Number(bVal) || 0;
  const max = Math.max(numA, numB, 1);
  const aWins = numA > numB;
  const bWins = numB > numA;

  return (
    <div className="grid grid-cols-12 items-center gap-4 px-4 py-3.5">
      <div className="col-span-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className={cn(aWins ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-foreground')}>
            {numA.toLocaleString()}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden flex justify-end">
          <div
            className={cn('h-full rounded-full transition-all', aWins ? 'bg-emerald-500' : 'bg-muted-foreground/40')}
            style={{ width: `${Math.max(2, (numA / max) * 100)}%` }}
          />
        </div>
      </div>

      <div className="col-span-4 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>

      <div className="col-span-4 space-y-1.5">
        <div className="flex items-center justify-end text-xs font-mono tabular-nums">
          <span className={cn(bWins ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-foreground')}>
            {numB.toLocaleString()}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all', bWins ? 'bg-emerald-500' : 'bg-muted-foreground/40')}
            style={{ width: `${Math.max(2, (numB / max) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function AnalyticsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialU1 = searchParams?.get('u1') || searchParams?.get('user1') || 'torvalds';
  const initialU2 = searchParams?.get('u2') || searchParams?.get('user2') || 'sindresorhus';

  const [userA, setUserA] = useState(initialU1);
  const [userB, setUserB] = useState(initialU2);
  const [copied, setCopied] = useState(false);

  const { comparison, loading, error, compareUsers } = useCompareUsers();

  useEffect(() => {
    setUserA(initialU1);
    setUserB(initialU2);
    compareUsers([initialU1, initialU2]);
  }, [initialU1, initialU2, compareUsers]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const a = userA.trim().replace(/^@/, '');
    const b = userB.trim().replace(/^@/, '');
    if (!a || !b) return;
    compareUsers([a, b]);
    router.replace(`/analytics?u1=${encodeURIComponent(a)}&u2=${encodeURIComponent(b)}`);
  };

  const handleSwap = () => {
    const a = userA.trim().replace(/^@/, '');
    const b = userB.trim().replace(/^@/, '');
    setUserA(b);
    setUserB(a);
    router.replace(`/analytics?u1=${encodeURIComponent(b)}&u2=${encodeURIComponent(a)}`);
  };

  const handleShare = async () => {
    try {
      const url = `${window.location.origin}/analytics?u1=${encodeURIComponent(userA)}&u2=${encodeURIComponent(userB)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const profiles = comparison?.users || comparison?.profiles || [];
  const pA = profiles[0] || null;
  const pB = profiles[1] || null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        kicker="Comparison"
        title="Head-to-head developer comparison"
        description="Compare verified 365-day contributions, commits, followers, and repository output between any two GitHub accounts."
        action={
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link copied' : 'Share'}</span>
          </button>
        }
      />

      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={userA}
            onChange={(e) => setUserA(e.target.value)}
            placeholder="First username"
            className="flex-1 h-10 px-3 rounded-md border border-border bg-background text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap developers"
            className="inline-flex items-center justify-center h-10 w-10 rounded-md border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors self-center shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={userB}
            onChange={(e) => setUserB(e.target.value)}
            placeholder="Second username"
            className="flex-1 h-10 px-3 rounded-md border border-border bg-background text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-60 transition-opacity shrink-0 cursor-pointer"
          >
            <span>{loading ? 'Loading...' : 'Compare'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Presets:</span>
          {PRESETS.map(([a, b]) => (
            <button
              key={`${a}-${b}`}
              type="button"
              onClick={() => router.replace(`/analytics?u1=${a}&u2=${b}`)}
              className="px-2 py-1 rounded border border-border bg-secondary/50 hover:bg-secondary font-mono text-[11px] text-foreground transition-colors cursor-pointer"
            >
              {a} vs {b}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-border bg-card p-10 text-center text-xs text-muted-foreground font-mono">
          Fetching comparison metrics...
        </div>
      ) : error ? (
        <EmptyState
          icon={GitCompareArrows}
          title="Comparison unavailable"
          description={error}
        />
      ) : !pA || !pB ? (
        <EmptyState
          icon={GitCompareArrows}
          title="Select two developers"
          description="Enter two GitHub handles above to compare verified activity."
        />
      ) : (
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="grid grid-cols-12 items-center gap-4 px-4 py-5 border-b border-border bg-secondary/30">
            <Link href={`/profile/${pA.username}`} className="col-span-5 flex items-center gap-3 min-w-0 group">
              <Image
                src={pA.avatarUrl || `https://github.com/${pA.username}.png?size=96`}
                alt={pA.username}
                width={44}
                height={44}
                unoptimized
                className="h-11 w-11 rounded-full border border-border object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground truncate group-hover:underline">
                  {pA.name || pA.username}
                </div>
                <div className="text-xs font-mono text-muted-foreground truncate">
                  @{pA.username}
                </div>
              </div>
            </Link>

            <div className="col-span-2 text-center font-mono text-xs text-muted-foreground">
              VS
            </div>

            <Link href={`/profile/${pB.username}`} className="col-span-5 flex items-center justify-end gap-3 min-w-0 text-right group">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground truncate group-hover:underline">
                  {pB.name || pB.username}
                </div>
                <div className="text-xs font-mono text-muted-foreground truncate">
                  @{pB.username}
                </div>
              </div>
              <Image
                src={pB.avatarUrl || `https://github.com/${pB.username}.png?size=96`}
                alt={pB.username}
                width={44}
                height={44}
                unoptimized
                className="h-11 w-11 rounded-full border border-border object-cover shrink-0"
              />
            </Link>
          </div>

          <div className="divide-y divide-border">
            <MetricComparisonRow
              label="Total contributions"
              aVal={pA.lifetime?.contributions ?? pA.totalContributions ?? 0}
              bVal={pB.lifetime?.contributions ?? pB.totalContributions ?? 0}
            />
            <MetricComparisonRow
              label="Public contributions"
              aVal={pA.lifetime?.publicContributions ?? pA.publicContributions ?? 0}
              bVal={pB.lifetime?.publicContributions ?? pB.publicContributions ?? 0}
            />
            <MetricComparisonRow
              label="Commits"
              aVal={pA.lifetime?.commits ?? pA.totalCommits ?? 0}
              bVal={pB.lifetime?.commits ?? pB.totalCommits ?? 0}
            />
            <MetricComparisonRow
              label="Pull requests"
              aVal={pA.lifetime?.pullRequests ?? pA.totalPullRequests ?? 0}
              bVal={pB.lifetime?.pullRequests ?? pB.totalPullRequests ?? 0}
            />
            <MetricComparisonRow
              label="Code reviews"
              aVal={pA.lifetime?.reviews ?? pA.totalReviews ?? 0}
              bVal={pB.lifetime?.reviews ?? pB.totalReviews ?? 0}
            />
            <MetricComparisonRow
              label="Followers"
              aVal={pA.followers ?? 0}
              bVal={pB.followers ?? 0}
            />
            <MetricComparisonRow
              label="Public repositories"
              aVal={pA.lifetime?.publicRepos ?? pA.publicRepos ?? 0}
              bVal={pB.lifetime?.publicRepos ?? pB.publicRepos ?? 0}
            />
            <MetricComparisonRow
              label="Longest streak (days)"
              aVal={pA.lifetime?.streak ?? pA.longestStreak ?? 0}
              bVal={pB.lifetime?.streak ?? pB.longestStreak ?? 0}
            />
          </div>

          {((pA.topLanguages && pA.topLanguages.length > 0) || (pB.topLanguages && pB.topLanguages.length > 0)) && (() => {
            const langsA = (pA.topLanguages || []).map((l) => l.name);
            const langsB = (pB.topLanguages || []).map((l) => l.name);
            const setB = new Set(langsB);
            const shared = langsA.filter((l) => setB.has(l));
            return (
              <div className="p-4 border-t border-border bg-secondary/10 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    @{pA.username} stack
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {langsA.slice(0, 5).map((l) => (
                      <span key={l} className="px-2 py-0.5 rounded border border-border bg-card font-mono text-[11px]">
                        {l}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Shared languages ({shared.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {shared.length === 0 ? (
                      <span className="text-muted-foreground">No top-stack overlap</span>
                    ) : (
                      shared.map((l) => (
                        <span key={l} className="px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-[11px]">
                          {l}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div className="space-y-1.5 md:text-right">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    @{pB.username} stack
                  </div>
                  <div className="flex flex-wrap md:justify-end gap-1">
                    {langsB.slice(0, 5).map((l) => (
                      <span key={l} className="px-2 py-0.5 rounded border border-border bg-card font-mono text-[11px]">
                        {l}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="px-4 py-3 border-t border-border bg-secondary/20 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
            <span>{formatNumber(pA.lifetime?.contributions ?? pA.totalContributions ?? 0)} contribs</span>
            <span>365-day GitHub GraphQL data</span>
            <span>{formatNumber(pB.lifetime?.contributions ?? pB.totalContributions ?? 0)} contribs</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-xs font-mono text-muted-foreground">
          Loading comparison engine...
        </div>
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
