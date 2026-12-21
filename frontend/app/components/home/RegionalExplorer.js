'use client';

import Link from 'next/link';
import { ArrowUpRight, Users } from 'lucide-react';
import { SectionHeader, RankBadge, LoadingRows, EmptyState } from '../ui/DataPrimitives';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/app/utils/helpers';

export default function RegionalExplorer({
  regions,
  activeCountry,
  onSelectCountry,
  users,
  isLoading,
  error,
}) {
  const isPakistan = activeCountry.toLowerCase() === 'pakistan';

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
      <SectionHeader
        kicker="Directory"
        title="Regional leaderboard"
        description="Top verified contributors sorted by 365-day GraphQL contributions. Accounts exhibiting anomalous commit activity or fewer than 70 followers are excluded."
        action={
          <Link
            href={activeCountry === 'all' ? '/leaderboard' : `/leaderboard?location=${encodeURIComponent(activeCountry)}`}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors"
          >
            <span>Full leaderboard</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        }
      />

      {/* Segmented region tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {regions.map((region) => {
          const isActive = region.id === activeCountry;
          return (
            <button
              key={region.id}
              type="button"
              onClick={() => onSelectCountry(region.id)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer',
                isActive
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-ring'
              )}
            >
              {region.name}
            </button>
          );
        })}
      </div>

      {/* Dense table */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="hidden sm:grid grid-cols-12 gap-4 px-4 py-2.5 border-b border-border bg-secondary/40 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          <div className="col-span-1">Rank</div>
          <div className="col-span-5">Developer</div>
          <div className="col-span-2 text-right">Contributions</div>
          <div className="col-span-2 text-right">Followers</div>
          <div className="col-span-2 text-right">Location</div>
        </div>

        {isLoading ? (
          <LoadingRows count={6} />
        ) : error ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="Unable to load rankings"
              description={error}
            />
          </div>
        ) : users.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No indexed developers for this region yet"
              description="Connect MongoDB Atlas or search a specific username to index developers in this cohort."
            />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {users.map((user, idx) => {
              const handle = user.username || user.login;
              const officialRank = user.officialRank || user.countryRankAll || user.countryRank || null;
              const total = user.totalContributions ?? user.contributions ?? 0;
              return (
                <Link
                  key={handle || idx}
                  href={`/profile/${handle}`}
                  className="grid grid-cols-12 gap-4 items-center px-4 py-3 hover:bg-secondary/40 transition-colors"
                >
