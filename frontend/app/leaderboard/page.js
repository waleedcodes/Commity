// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search, Download, RefreshCw, Users, ArrowUpRight } from 'lucide-react';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { formatNumber } from '../utils/helpers';
import { SectionHeader, StatTile, RankBadge, LoadingRows, EmptyState } from '../components/ui/DataPrimitives';
import { cn } from '@/lib/utils';

const REGIONS = [
  { id: 'all', label: 'Worldwide' },
  { id: 'Pakistan', label: 'Pakistan' },
  { id: 'United States', label: 'United States' },
  { id: 'India', label: 'India' },
  { id: 'Germany', label: 'Germany' },
  { id: 'United Kingdom', label: 'United Kingdom' },
  { id: 'Canada', label: 'Canada' },
  { id: 'Japan', label: 'Japan' },
  { id: 'France', label: 'France' },
  { id: 'Singapore', label: 'Singapore' },
];

const CATEGORIES = [
  { id: 'contributions', label: 'All contributions' },
  { id: 'public_contributions', label: 'Public' },
  { id: 'commits', label: 'Commits' },
  { id: 'followers', label: 'Followers' },
  { id: 'repositories', label: 'Repositories' },
];

function LeaderboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialLocation = searchParams?.get('location') || 'all';
  const [selectedRegion, setSelectedRegion] = useState(initialLocation);
  const [selectedCategory, setSelectedCategory] = useState('contributions');
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');

  const { leaderboard, loading, error, regionSummary, refetch } = useLeaderboard({
    category: selectedCategory,
    location: selectedRegion !== 'all' ? selectedRegion : undefined,
    limit: 100,
  });

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const lang = languageFilter.trim().toLowerCase();
    return leaderboard.filter((u) => {
      const handle = (u.username || u.login || '').toLowerCase();
      const name = (u.name || '').toLowerCase();
      const matchesQ = !q || handle.includes(q) || name.includes(q);
      const matchesLang =
        !lang ||
        (u.topLanguages || []).some((l) => (l.name || '').toLowerCase().includes(lang));
      return matchesQ && matchesLang;
    });
  }, [leaderboard, searchQuery, languageFilter]);

  const handleRegionChange = (regionId) => {
    setSelectedRegion(regionId);
    const nextUrl = regionId === 'all' ? '/leaderboard' : `/leaderboard?location=${encodeURIComponent(regionId)}`;
    router.replace(nextUrl, { scroll: false });
  };

  const handleExportCsv = () => {
    if (!filteredRows.length) return;
    const header = ['Rank', 'Username', 'Name', 'Location', 'Total Contributions', 'Public Contributions', 'Commits', 'Followers', 'Repositories'];
    const lines = filteredRows.map((u, idx) => [
      u.officialRank || u.countryRankAll || idx + 1,
      u.username || u.login || '',
      `"${String(u.name || '').replace(/"/g, '""')}"`,
      `"${String(u.location || '').replace(/"/g, '""')}"`,
      u.totalContributions || 0,
      u.publicContributions || 0,
      u.totalCommits || 0,
      u.followers || 0,
      u.publicRepos || 0,
    ].join(','));
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `commity-leaderboard-${selectedRegion.toLowerCase().replace(/\s+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isPakistan = selectedRegion.toLowerCase() === 'pakistan';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        kicker="Rankings"
        title="Developer leaderboard"
        description="Verified GitHub rankings excluding organizations, commit-loop anomalies, and accounts under 70 followers."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {/* Compact KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label="Active scope"
          value={selectedRegion === 'all' ? 'Global' : selectedRegion}
          meta={regionSummary?.cadence || 'Snapshot verified'}
        />
        <StatTile
          label="Rows returned"
          value={loading ? '—' : filteredRows.length.toLocaleString()}
          meta="Filtered non-anomalous"
        />
        <StatTile
          label="Min. followers"
          value="70"
          meta="National ranking gate"
        />
        <StatTile
          label="Top quota"
          value="256"
          meta="Per regional snapshot"
        />
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => handleRegionChange(r.id)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer',
                selectedRegion === r.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-ring'
              )}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="inline-flex flex-wrap gap-1 rounded-md border border-border bg-card p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  'px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer',
                  selectedCategory === cat.id
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter username..."
                className="h-9 w-full sm:w-48 pl-8 pr-3 rounded-md border border-border bg-card text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>
            <input
              type="text"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              placeholder="Language (e.g. TypeScript)"
              className="h-9 w-full sm:w-44 px-3 rounded-md border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2.5 border-b border-border bg-secondary/40 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          <div className="col-span-1">Rank</div>
          <div className="col-span-4">Developer</div>
          <div className="col-span-2 text-right">Contributions</div>
          <div className="col-span-1 text-right">Public</div>
          <div className="col-span-1 text-right">Commits</div>
          <div className="col-span-1 text-right">Followers</div>
          <div className="col-span-2 text-right">Location</div>
        </div>

        {loading ? (
          <LoadingRows count={10} />
        ) : error ? (
          <div className="p-6">
            <EmptyState icon={Users} title="Failed to load leaderboard" description={error} />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching developers"
              description="Try clearing your filters or switching to another region."
            />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredRows.map((user, idx) => {
              const handle = user.username || user.login;
              const officialRank = user.officialRank || user.countryRankAll || user.countryRank || null;
              return (
                <Link
                  key={handle || idx}
                  href={`/profile/${handle}`}
                  className="grid grid-cols-12 gap-3 items-center px-4 py-3 hover:bg-secondary/40 transition-colors group"
                >
                  <div className="col-span-2 md:col-span-1">
                    {selectedRegion === 'all' ? (
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    ) : (
                      <RankBadge
                        rank={officialRank}
                        regionCode={isPakistan ? 'PK' : undefined}
                      />
                    )}
                  </div>

                  <div className="col-span-7 md:col-span-4 flex items-center gap-3 min-w-0">
                    <Image
                      src={user.avatarUrl || `https://github.com/${handle}.png?size=64`}
                      alt={handle}
                      width={32}
                      height={32}
                      unoptimized
                      className="h-8 w-8 rounded-full object-cover border border-border bg-secondary shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate flex items-center gap-1">
                        <span className="truncate">{user.name || handle}</span>
                        <ArrowUpRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </div>
                      <div className="text-xs font-mono text-muted-foreground truncate">
                        @{handle}
                      </div>
                    </div>
                  </div>

                  <div className="col-span-3 md:col-span-2 text-right font-mono text-sm font-medium tabular-nums text-foreground">
                    {Number(user.totalContributions || 0).toLocaleString()}
                  </div>

                  <div className="hidden md:block col-span-1 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {formatNumber(user.publicContributions || 0)}
                  </div>

                  <div className="hidden md:block col-span-1 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {formatNumber(user.totalCommits || 0)}
                  </div>

                  <div className="hidden md:block col-span-1 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {formatNumber(user.followers || 0)}
                  </div>

                  <div className="hidden md:block col-span-2 text-right text-xs text-muted-foreground truncate">
                    {user.location || '—'}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="rounded-lg border border-border bg-card overflow-hidden">
            <LoadingRows count={8} />
          </div>
        </div>
      }
    >
      <LeaderboardContent />
    </Suspense>
  );
}
