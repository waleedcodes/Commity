// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { RotateCw, Activity, ArrowUpRight } from 'lucide-react';
import { apiService } from '../services/api';
import { formatNumber, formatRelativeTime } from '../utils/helpers';
import { SectionHeader, StatTile, LoadingRows, EmptyState } from '../components/ui/DataPrimitives';
import { cn } from '@/lib/utils';

const ACTIVITY_PRESETS = ['waleedcodes', 'farhanashrafdev', 'antfu', 'torvalds'];

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [topContributors, setTopContributors] = useState([]);
  const [topLanguages, setTopLanguages] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [activityUser, setActivityUser] = useState('waleedcodes');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadActivity = useCallback(async (handle) => {
    try {
      const res = await apiService.get(`/users/${encodeURIComponent(handle)}/activity`);
      const raw = res?.data;
      const events = Array.isArray(raw) ? raw : raw?.events || [];
      setRecentActivity(events.slice(0, 8));
    } catch {
      setRecentActivity([]);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setIsRefreshing(true);
    const [statsRes, globalRes, lbRes] = await Promise.allSettled([
      apiService.get('/platform/stats'),
      apiService.get('/analytics/global'),
      apiService.get('/leaderboard', { limit: 6, category: 'contributions' }),
    ]);

    if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
      setOverview(statsRes.value.data);
    } else if (globalRes.status === 'fulfilled' && globalRes.value?.data?.overview) {
      setOverview(globalRes.value.data.overview);
    }

    if (globalRes.status === 'fulfilled' && globalRes.value?.data?.distributions?.languages) {
      setTopLanguages(globalRes.value.data.distributions.languages.slice(0, 6));
    }

    if (lbRes.status === 'fulfilled' && lbRes.value?.data) {
      const list = Array.isArray(lbRes.value.data) ? lbRes.value.data : lbRes.value.data.users || [];
      setTopContributors(list.slice(0, 6));
    }

    await loadActivity(activityUser);
    setIsLoading(false);
    setIsRefreshing(false);
  }, [activityUser, loadActivity]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const maxLangCount = Math.max(...topLanguages.map((l) => l.userCount || l.count || 0), 1);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        kicker="Overview"
        title="Platform dashboard"
        description="Live summary of indexed developers, language distribution, and recent public GitHub events."
        action={
          <button
            type="button"
            onClick={loadDashboard}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer"
          >
            <RotateCw className={cn('w-3.5 h-3.5', isRefreshing && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label="Indexed users"
          value={isLoading ? '—' : overview?.totalUsers || overview?.indexedDevelopers ? Number(overview.totalUsers || overview.indexedDevelopers).toLocaleString() : '—'}
          meta="Non-anomalous accounts"
        />
        <StatTile
          label="Repositories"
          value={isLoading ? '—' : overview?.totalRepositories ? formatNumber(overview.totalRepositories) : '—'}
          meta="Public repositories"
        />
        <StatTile
          label="Contributions"
          value={isLoading ? '—' : overview?.totalContributions || overview?.totalCommits ? formatNumber(overview.totalContributions || overview.totalCommits) : '—'}
          meta="365-day aggregate"
          accent
        />
        <StatTile
          label="Data source"
          value="GraphQL"
          meta="Direct GitHub API"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top contributors */}
        <div className="lg:col-span-2 rounded-lg border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">Top contributors</h2>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <span>View all</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          {isLoading ? (
            <LoadingRows count={5} />
          ) : topContributors.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Activity}
                title="No contributor data"
                description="Waiting for database connection."
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {topContributors.map((dev, idx) => {
                const handle = dev.username || dev.login;
                return (
                  <Link
                    key={handle}
                    href={`/profile/${handle}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-secondary/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-muted-foreground w-5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <Image
                        src={dev.avatarUrl || `https://github.com/${handle}.png?size=64`}
                        alt={handle}
                        width={28}
                        height={28}
                        unoptimized
                        className="h-7 w-7 rounded-full object-cover border border-border shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">
                          {dev.name || handle}
                        </div>
                        <div className="text-xs font-mono text-muted-foreground truncate">
                          @{handle}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-medium tabular-nums text-foreground">
                      {Number(dev.totalContributions || 0).toLocaleString()}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Language distribution */}
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">Top languages</h2>
          </div>
          <div className="p-4 space-y-3">
            {topLanguages.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No language stats available yet.
              </p>
            ) : (
              topLanguages.map((lang) => {
                const name = lang._id || lang.name || 'Unknown';
                const count = lang.userCount || lang.count || 0;
                const pct = Math.round((count / maxLangCount) * 100);
                return (
                  <div key={name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{name}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">{count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(4, pct)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Live activity stream */}
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Recent public events</h2>
          <div className="flex flex-wrap gap-1">
            {ACTIVITY_PRESETS.map((handle) => (
              <button
                key={handle}
                type="button"
                onClick={() => setActivityUser(handle)}
                className={cn(
                  'px-2 py-1 rounded text-xs font-mono transition-colors cursor-pointer',
                  activityUser === handle
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary/60 text-muted-foreground hover:text-foreground'
                )}
              >
                @{handle}
              </button>
            ))}
          </div>
        </div>

        {recentActivity.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Activity}
              title={`No recent public events for @${activityUser}`}
              description="GitHub public event streams only expose recent public repository actions."
            />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {recentActivity.map((ev, idx) => (
              <div key={ev.id || idx} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                <div className="min-w-0 truncate">
                  <span className="font-mono text-foreground">{ev.type || 'Event'}</span>
                  {ev.repo?.name && (
                    <span className="text-muted-foreground ml-2 font-mono">{ev.repo.name}</span>
                  )}
                </div>
                <span className="text-muted-foreground shrink-0 font-mono tabular-nums">
                  {ev.created_at || ev.createdAt ? formatRelativeTime(ev.created_at || ev.createdAt) : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
