// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight, ArrowUpRight, Users } from 'lucide-react';
import { apiService } from '../services/api';
import { formatNumber } from '../utils/helpers';
import { SectionHeader, RankBadge, LoadingRows, EmptyState } from '../components/ui/DataPrimitives';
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
];

const STACKS = ['all', 'TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java'];

export default function ProfilesDirectoryPage() {
  const router = useRouter();
  const [region, setRegion] = useState('all');
  const [stack, setStack] = useState('all');
  const [lookup, setLookup] = useState('');
  const [filterText, setFilterText] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = {
          limit: 60,
          category: 'contributions',
          ...(region !== 'all' ? { location: region } : {}),
          ...(stack !== 'all' ? { language: stack } : {}),
        };
        const res = await apiService.get('/leaderboard', params);
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : res?.data?.users || [];
        setUsers(list);
      } catch (err) {
        if (!active) return;
        setUsers([]);
        setError(err?.message || 'Unable to load developer directory.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [region, stack]);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.username || '').toLowerCase().includes(q) ||
        (u.name || '').toLowerCase().includes(q) ||
        (u.location || '').toLowerCase().includes(q)
    );
  }, [users, filterText]);

  const handleLookup = (e) => {
    e.preventDefault();
    const cleaned = lookup.trim().replace(/^@/, '');
    if (cleaned) {
      router.push(`/profile/${encodeURIComponent(cleaned)}`);
    }
  };

  const isPakistan = region.toLowerCase() === 'pakistan';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        kicker="Directory"
        title="Developer profiles"
        description="Browse indexed maintainers or jump straight to any GitHub handle for live GraphQL analysis."
      />

      {/* Direct profile lookup */}
      <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2 max-w-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="Inspect any GitHub username (e.g. waleedcodes, antfu)"
            className="w-full h-10 pl-9 pr-3 rounded-md border border-border bg-card text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
        >
          <span>Open profile</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Region & stack filters */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {REGIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegion(r.id)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer',
                  region === r.id
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-ring'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter loaded profiles..."
            className="h-9 w-full md:w-56 px-3 rounded-md border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mr-1">Stack:</span>
          {STACKS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStack(s)}
              className={cn(
                'px-2.5 py-1 rounded text-xs font-mono whitespace-nowrap border transition-colors cursor-pointer',
                stack === s
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              )}
            >
              {s === 'all' ? 'All stacks' : s}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Grid */}
      {loading ? (
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <LoadingRows count={8} />
        </div>
      ) : error ? (
        <EmptyState icon={Users} title="Directory unavailable" description={error} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching developers"
          description="Use the search box above to fetch and analyze any GitHub profile directly."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((dev) => {
            const handle = dev.username || dev.login;
            const rank = dev.officialRank || dev.countryRankAll || dev.countryRank || null;
            const primaryLang = dev.topLanguages?.[0]?.name || dev.primaryLanguage || null;
            return (
              <Link
                key={handle}
                href={`/profile/${handle}`}
                className="group rounded-lg border border-border bg-card p-4 hover:border-ring transition-colors flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Image
                      src={dev.avatarUrl || `https://github.com/${handle}.png?size=80`}
                      alt={handle}
                      width={40}
                      height={40}
                      unoptimized
                      className="h-10 w-10 rounded-full object-cover border border-border bg-secondary shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground truncate flex items-center gap-1">
                        <span className="truncate">{dev.name || handle}</span>
                        <ArrowUpRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
                      </div>
                      <div className="text-xs font-mono text-muted-foreground truncate">
                        @{handle}
                      </div>
                    </div>
                  </div>
                  <RankBadge
                    rank={rank}
                    regionCode={isPakistan ? 'PK' : undefined}
                  />
                </div>

                {dev.bio && (
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {dev.bio}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Contribs</div>
                    <div className="font-mono text-xs font-semibold tabular-nums text-foreground">
                      {formatNumber(dev.totalContributions || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Followers</div>
                    <div className="font-mono text-xs font-semibold tabular-nums text-foreground">
                      {formatNumber(dev.followers || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Lang</div>
                    <div className="font-mono text-xs text-foreground truncate">
                      {primaryLang || '—'}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
