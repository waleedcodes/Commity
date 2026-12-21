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
