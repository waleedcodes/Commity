// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useEffect, useMemo, useCallback, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  MapPin,
  Building2,
  Link2,
  GitCompareArrows,
  Star,
  GitFork,
  Search,
  AlertCircle,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { apiService } from '../../services/api';
import { useUser, useUserActivity, useUserRepositories, useUserStreak } from '../../hooks/useUsers';
import { formatNumber, formatDate, formatRelativeTime } from '../../utils/helpers';
import { StatTile, RankBadge, EmptyState } from '../../components/ui/DataPrimitives';
import ContributionHeatmap from '../../components/ContributionHeatmap';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'audit', label: 'Audit & Signals' },
  { id: 'repositories', label: 'Repositories' },
  { id: 'activity', label: 'Activity' },
  { id: 'badges', label: 'README Badges' },
];

export default function UserProfilePage({ params }) {
  const routeParams = useParams();
  const resolvedUsername =
    routeParams?.username ||
    (typeof params?.then === 'function' ? use(params)?.username : params?.username) ||
    '';

  const [activeTab, setActiveTab] = useState('overview');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState(null);
  const [autoSyncAttempted, setAutoSyncAttempted] = useState(false);
  const [syncError, setSyncError] = useState(null);

  const [repoSearch, setRepoSearch] = useState('');
  const [repoSort, setRepoSort] = useState('stars');

  const [badgeType, setBadgeType] = useState('card');
  const [badgeTheme, setBadgeTheme] = useState('dark');
  const [badgeFormat, setBadgeFormat] = useState('markdown');
  const [copiedBadge, setCopiedBadge] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedProof, setCopiedProof] = useState(false);
  const [origin, setOrigin] = useState('https://commity.app');

  const [audit, setAudit] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const { user, loading: userLoading, error: userError, refetch } = useUser(resolvedUsername);
  const { streak } = useUserStreak(resolvedUsername);
  const { repositories, loading: reposLoading } = useUserRepositories(resolvedUsername);
  const { activity, loading: activityLoading } = useUserActivity(resolvedUsername);

  useEffect(() => {
    if (!user?.username && !resolvedUsername) return;
    let active = true;
    const handle = user?.username || resolvedUsername;
    setAuditLoading(true);
    apiService
      .get(`/users/${encodeURIComponent(handle)}/audit`)
      .then((res) => {
        if (active && res?.data) setAudit(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuditLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.username, resolvedUsername]);

  const triggerSync = useCallback(async () => {
    if (!resolvedUsername) return;
    setIsSyncing(true);
    setSyncNotice(null);
    setSyncError(null);
    try {
      await apiService.post(`/users/${encodeURIComponent(resolvedUsername)}/sync`, {});
      apiService.invalidate(`/users/${encodeURIComponent(resolvedUsername)}`);
      await refetch();
      setSyncNotice('Synced with GitHub GraphQL.');
      setTimeout(() => setSyncNotice(null), 3500);
    } catch (err) {
      setSyncError(err?.message || 'Failed to sync profile from GitHub.');
    } finally {
      setIsSyncing(false);
    }
  }, [resolvedUsername, refetch]);

  // Automatically fetch & index uncached profiles once
  useEffect(() => {
    if (!userLoading && !user && !autoSyncAttempted && resolvedUsername) {
      setAutoSyncAttempted(true);
      triggerSync();
    }
  }, [userLoading, user, autoSyncAttempted, resolvedUsername, triggerSync]);

  const userHandle = user?.username || user?.login || resolvedUsername;
  const isPakistan = (user?.location || '').toLowerCase().includes('pakistan');
  const countryRankAll = user?.countryRankAll || user?.countryRank || null;
  const countryRankPublic = user?.countryRankPublic || null;
  const countryRankCommits = user?.countryRankCommits || null;

  const totalContribs = user?.totalContributions ?? 0;
  const publicContribs = user?.publicContributions ?? 0;
  const privateContribs = user?.privateContributions ?? Math.max(0, totalContribs - publicContribs);
  const publicPct = totalContribs > 0 ? Math.round((publicContribs / totalContribs) * 100) : 0;
  const privatePct = totalContribs > 0 ? Math.max(0, 100 - publicPct) : 0;

  const languages = useMemo(() => {
    const list = Array.isArray(user?.topLanguages) ? user.topLanguages : [];
    return list.slice(0, 8);
  }, [user?.topLanguages]);

  const filteredRepos = useMemo(() => {
    const list = Array.isArray(repositories) ? repositories : [];
    const q = repoSearch.trim().toLowerCase();
    const filtered = list.filter(
      (r) =>
        !q ||
        (r.name || '').toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.language || '').toLowerCase().includes(q)
    );

    return [...filtered].sort((a, b) => {
      if (repoSort === 'forks') return (b.forks || b.forksCount || 0) - (a.forks || a.forksCount || 0);
      if (repoSort === 'name') return (a.name || '').localeCompare(b.name || '');
      if (repoSort === 'updated') return new Date(b.updatedAt || b.pushed_at || 0) - new Date(a.updatedAt || a.pushed_at || 0);
      return (b.stars || b.stargazersCount || b.stargazers_count || 0) - (a.stars || a.stargazersCount || a.stargazers_count || 0);
    });
  }, [repositories, repoSearch, repoSort]);

  const badgePath =
    badgeType === 'card'
      ? `/api/users/${encodeURIComponent(userHandle)}/card.svg?theme=${badgeTheme}`
      : badgeType === 'rank'
      ? `/api/users/${encodeURIComponent(userHandle)}/badge.svg`
      : `/api/users/${encodeURIComponent(userHandle)}/streak.svg`;
  const fullBadgeUrl = `${origin}${badgePath}`;
  const profileUrl = `${origin}/profile/${encodeURIComponent(userHandle)}`;
  const badgeLabel = badgeType === 'card' ? 'Card' : badgeType === 'rank' ? 'Rank' : 'Streak';
  const badgeSnippet =
    badgeFormat === 'markdown'
      ? `[![Commity ${badgeLabel}](${fullBadgeUrl})](${profileUrl})`
      : `<a href="${profileUrl}"><img src="${fullBadgeUrl}" alt="Commity ${userHandle}" /></a>`;

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  if (userLoading || (isSyncing && !user)) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-3">
        <RefreshCw className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
        <p className="text-xs font-mono text-muted-foreground">
          {isSyncing ? `Syncing @${resolvedUsername} from GitHub GraphQL...` : `Loading @${resolvedUsername}...`}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20">
        <EmptyState
          icon={AlertCircle}
          title={`Could not load @${resolvedUsername}`}
          description={syncError || userError || 'The GitHub profile may not exist or the database may be unreachable.'}
          action={
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={triggerSync}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry sync</span>
              </button>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary"
              >
                Directory
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <Link href="/profile" className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Developers</span>
        </Link>
        <div className="flex items-center gap-2">
          {syncNotice && (
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              {syncNotice}
            </span>
          )}
          {syncError && (
            <span className="font-mono text-[11px] text-red-500">
              {syncError}
            </span>
          )}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-8 border-b border-border">
        <div className="flex items-start gap-5">
          <Image
            src={user.avatarUrl || `https://github.com/${userHandle}.png?size=160`}
            alt={userHandle}
            width={96}
            height={96}
            unoptimized
            className="h-20 w-20 sm:h-24 sm:w-24 rounded-full border border-border object-cover bg-secondary shrink-0"
          />
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                {user.name || userHandle}
              </h1>
              <span className="text-sm font-mono text-muted-foreground">@{userHandle}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <RankBadge
                rank={countryRankAll}
                regionCode={isPakistan ? 'PK' : undefined}
              />
              {countryRankPublic && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] border border-border bg-secondary/50 text-foreground tabular-nums">
                  #{countryRankPublic} Public
                </span>
              )}
              {countryRankCommits && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] border border-border bg-secondary/50 text-foreground tabular-nums">
                  #{countryRankCommits} Commits
                </span>
              )}
              {!countryRankAll && isPakistan && (
                <span className="text-[11px] text-muted-foreground">
                  Top 256 requires 70+ followers &amp; non-anomalous activity
                </span>
              )}
            </div>

            {user.bio && (
              <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                {user.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
              {user.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {user.location}
                </span>
              )}
              {user.company && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" /> {user.company}
                </span>
              )}
              {user.blog && (
                <a
                  href={user.blog.startsWith('http') ? user.blog : `https://${user.blog}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" /> {user.blog}
                </a>
              )}
              {user.githubCreatedAt && (
                <span>Joined {formatDate(user.githubCreatedAt)}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={triggerSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
            <span>{isSyncing ? 'Syncing...' : 'Sync GitHub'}</span>
          </button>
          <Link
            href={`/analytics?u1=${encodeURIComponent(userHandle)}&u2=torvalds`}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors"
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>Compare</span>
          </Link>
          <button
            type="button"
            onClick={() => copyText(profileUrl, setCopiedShare)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedShare ? 'Copied' : 'Share'}</span>
          </button>
          <a
            href={`https://github.com/${userHandle}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-border bg-card text-foreground hover:bg-secondary transition-colors"
            aria-label="Open on GitHub"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile
          label="365-day total"
          value={Number(totalContribs).toLocaleString()}
          meta="GraphQL calendar"
          accent
        />
        <StatTile
          label="Public"
          value={Number(publicContribs).toLocaleString()}
          meta={`${publicPct}% of annual work`}
        />
        <StatTile
          label="Private"
          value={Number(privateContribs).toLocaleString()}
          meta={`${privatePct}% restricted`}
        />
        <StatTile
          label={isPakistan ? 'Pakistan rank' : 'Regional rank'}
          value={countryRankAll ? `#${countryRankAll}` : 'Unranked'}
          meta={countryRankAll ? 'Verified cohort' : 'Outside Top 256'}
        />
        <StatTile
          label="Followers"
          value={formatNumber(user.followers || 0)}
          meta={`${user.publicRepos || 0} public repos`}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {/* Public vs Private Ratio Bar */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">Contribution visibility split</span>
          <div className="flex items-center gap-4 font-mono text-[11px] text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Public {publicPct}%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-600" />
              Private {privatePct}%
            </span>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-secondary overflow-hidden flex">
          <div className="h-full bg-emerald-500" style={{ width: `${publicPct}%` }} />
          <div className="h-full bg-zinc-400 dark:bg-zinc-600" style={{ width: `${privatePct}%` }} />
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'px-3.5 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer',
              activeTab === tab.id
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <ContributionHeatmap
            calendar={
              Array.isArray(user.contributionCalendar) && user.contributionCalendar.length > 0
                ? user.contributionCalendar
                : audit?.calendar || []
            }
            signals={audit?.signals}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
            {/* Breakdown */}
            <div className="rounded-lg border border-border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">Activity breakdown</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Commits</div>
                  <div className="font-mono text-lg font-semibold tabular-nums text-foreground mt-1">
                    {Number(user.totalCommits || 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Pull requests</div>
                  <div className="font-mono text-lg font-semibold tabular-nums text-foreground mt-1">
                    {Number(user.totalPullRequests || 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Issues</div>
                  <div className="font-mono text-lg font-semibold tabular-nums text-foreground mt-1">
                    {Number(user.totalIssues || 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Reviews</div>
                  <div className="font-mono text-lg font-semibold tabular-nums text-foreground mt-1">
                    {Number(user.totalReviews || 0).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Streaks */}
            <div className="rounded-lg border border-border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">Streak metrics</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Current streak</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-foreground mt-1">
                    {streak?.currentStreak ?? user.contributionStreak ?? 0}d
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Longest streak</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-foreground mt-1">
                    {streak?.longestStreak ?? user.longestStreak ?? 0}d
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">All-time contribs</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-foreground mt-1">
                    {streak?.totalContributions ? Number(streak.totalContributions).toLocaleString() : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Languages + quick badge */}
          <div className="space-y-6">
            <div className="rounded-lg border border-border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">Top languages</h2>
              </div>
              <div className="p-4 space-y-3">
                {languages.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No language breakdown recorded yet.</p>
                ) : (
                  languages.map((lang) => {
                    const pct = Number(lang.percentage || 0);
                    return (
                      <div key={lang.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">{lang.name}</span>
                          <span className="font-mono tabular-nums text-muted-foreground">
                            {pct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Live badge</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('badges')}
                  className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 cursor-pointer"
                >
                  Embed code
                </button>
              </div>
              <div className="rounded-md border border-border bg-background p-4 flex justify-center">
                <Image
                  src={`/api/users/${encodeURIComponent(userHandle)}/badge.svg`}
                  alt={`${userHandle} Commity rank badge`}
                  width={320}
                  height={26}
                  unoptimized
                  className="h-7 w-auto"
                />
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        auditLoading && !audit ? (
          <div className="rounded-lg border border-border bg-card p-10 text-center font-mono text-xs text-muted-foreground">
            Auditing repositories and engineering signals...
          </div>
        ) : !audit ? (
          <EmptyState
            icon={ShieldCheck}
            title="Audit unavailable"
            description="Sync the profile first to run engineering signal & portfolio checks."
          />
        ) : (
          <div className="space-y-6">
            {/* Signals summary + Copy Proof-of-Work */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Verified engineering signals</h2>
                <p className="text-xs text-muted-foreground">
                  Metrics computed directly from GitHub GraphQL calendar, PR reviews, and {audit.portfolio.originalRepos} original repositories.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const md = [
                    `### @${userHandle} — Verified GitHub Engineering Signals`,
                    `- **365-Day Contributions:** ${Number(totalContribs).toLocaleString()} (${audit.signals.activeDays365} active days, ${audit.signals.consistencyPct}% weekly consistency)`,
                    `- **PRs & Reviews:** ${audit.signals.pullRequests} PRs · ${audit.signals.codeReviews} code reviews (${audit.signals.collaborationRatioPct}% collaboration ratio)`,
                    `- **Portfolio:** ${audit.portfolio.originalRepos} original repositories`,
                    countryRankAll ? `- **Regional Standing:** #${countryRankAll}${isPakistan ? ' Pakistan' : ''}` : null,
                    `Source: ${profileUrl}`,
                  ].filter(Boolean).join('\n');
                  copyText(md, setCopiedProof);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary shrink-0 cursor-pointer"
              >
                {copiedProof ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedProof ? 'Copied Markdown' : 'Copy Proof-of-Work'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatTile
                label="Collab & review ratio"
                value={`${audit.signals.collaborationRatioPct}%`}
                meta={`${audit.signals.pullRequests} PRs · ${audit.signals.codeReviews} reviews`}
                accent
              />
              <StatTile
                label="Weekly consistency"
                value={`${audit.signals.consistencyPct}%`}
                meta={`${audit.signals.activeWeeks} / ${audit.signals.totalWeeks} active weeks`}
              />
              <StatTile
                label="Weekday vs weekend"
                value={`${audit.signals.weekdaySharePct}% / ${audit.signals.weekendSharePct}%`}
                meta="Cadence split"
              />
              <StatTile
                label="Original repos"
                value={audit.portfolio.originalRepos}
                meta={`${audit.portfolio.forkedRepos} forks · ${audit.portfolio.archivedRepos} archived`}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Showcase Candidates */}
              <div className="rounded-lg border border-border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Top showcase-ready repos</h3>
                  <span className="text-[11px] font-mono text-muted-foreground">original, non-archived</span>
                </div>
                {audit.portfolio.showcaseCandidates.length === 0 ? (
                  <div className="p-6 text-xs text-muted-foreground">No original active repositories found.</div>
                ) : (
                  <div className="divide-y divide-border">
                    {audit.portfolio.showcaseCandidates.map((repo) => (
                      <div key={repo.name} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={repo.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-mono font-semibold text-foreground hover:underline inline-flex items-center gap-1"
                          >
                            <span>{repo.name}</span>
                            <ExternalLink className="w-3 h-3 text-muted-foreground" />
                          </a>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground tabular-nums">
                            <span>{repo.stargazersCount}★</span>
                            <span>{repo.completenessPct}% docs/meta</span>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {repo.description || 'No description provided.'}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono">
                          {repo.language && (
                            <span className="px-1.5 py-0.5 rounded border border-border bg-secondary text-foreground">
                              {repo.language}
                            </span>
                          )}
                          {repo.license ? (
                            <span className="px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                              {repo.license}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
                              No license
                            </span>
                          )}
                          <Link
                            href={`/explore?tab=repo&repo=${encodeURIComponent(`${userHandle}/${repo.name}`)}`}
                            className="ml-auto text-muted-foreground hover:text-foreground underline underline-offset-4"
                          >
                            PR audit →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actionable Blind Spots */}
              <div className="rounded-lg border border-border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Portfolio cleanup checklist</h3>
                  <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                    {audit.portfolio.recommendations.length} items
                  </span>
                </div>
                {audit.portfolio.recommendations.length === 0 ? (
                  <div className="p-6 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>All active original repositories have descriptions, licenses, and topics.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {audit.portfolio.recommendations.map((rec) => (
                      <div key={rec.id} className="p-4 space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className={cn(
                            'w-4 h-4 mt-0.5 shrink-0',
                            rec.severity === 'warn' ? 'text-amber-500' : 'text-muted-foreground'
                          )} />
                          <div className="space-y-1 min-w-0">
                            <div className="text-xs font-semibold text-foreground">{rec.title}</div>
                            <p className="text-xs text-muted-foreground leading-relaxed">{rec.action}</p>
                            {rec.repos?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {rec.repos.map((r) => (
                                  <a
                                    key={r.name}
                                    href={r.htmlUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-1.5 py-0.5 rounded border border-border bg-secondary/60 hover:bg-secondary font-mono text-[10px] text-foreground"
                                  >
                                    {r.name}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {activeTab === 'repositories' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={repoSearch}
                onChange={(e) => setRepoSearch(e.target.value)}
                placeholder="Search repositories..."
                className="w-full h-9 pl-8 pr-3 rounded-md border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>
            <div className="inline-flex rounded-md border border-border bg-card p-0.5 self-start">
              {['stars', 'forks', 'updated', 'name'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRepoSort(s)}
                  className={cn(
                    'px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer',
                    repoSort === s ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {reposLoading ? (
            <div className="rounded-lg border border-border bg-card p-8 text-center font-mono text-xs text-muted-foreground">
              Loading repositories...
            </div>
          ) : filteredRepos.length === 0 ? (
            <EmptyState title="No repositories found" description="Try adjusting your search filter." />
          ) : (
            <div className="rounded-lg border border-border bg-card divide-y divide-border overflow-hidden">
              {filteredRepos.map((repo) => (
                <div
                  key={repo.id || repo.name}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-secondary/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <a
                      href={repo.htmlUrl || repo.html_url || `https://github.com/${userHandle}/${repo.name}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-mono font-medium text-foreground hover:underline truncate inline-flex items-center gap-1.5"
                    >
                      <span>{repo.name}</span>
                      <ExternalLink className="w-3 h-3 text-muted-foreground" />
                    </a>
                    {repo.description && (
                      <p className="text-xs text-muted-foreground line-clamp-1">{repo.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground shrink-0 tabular-nums">
                    {repo.language && <span>{repo.language}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Star className="w-3 h-3" /> {repo.stars ?? repo.stargazersCount ?? repo.stargazers_count ?? 0}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="w-3 h-3" /> {repo.forks ?? repo.forksCount ?? repo.forks_count ?? 0}
                    </span>
                    <Link
                      href={`/explore?tab=repo&repo=${encodeURIComponent(`${userHandle}/${repo.name}`)}`}
                      className="px-2 py-0.5 rounded border border-border bg-background hover:bg-secondary text-foreground text-[10px]"
                    >
                      PR audit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        activityLoading ? (
          <div className="rounded-lg border border-border bg-card p-8 text-center font-mono text-xs text-muted-foreground">
            Loading recent public activity...
          </div>
        ) : !activity || activity.length === 0 ? (
          <EmptyState
            title="No recent public events"
            description="GitHub only exposes recent public repository events via the REST events stream."
          />
        ) : (
          <div className="rounded-lg border border-border bg-card divide-y divide-border overflow-hidden">
            {activity.map((ev, idx) => (
              <div key={ev.id || idx} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                <div className="min-w-0 truncate">
                  <span className="font-mono text-foreground">{ev.type}</span>
                  {ev.repo?.name && (
                    <span className="ml-2 font-mono text-muted-foreground">{ev.repo.name}</span>
                  )}
                </div>
                <span className="font-mono text-muted-foreground shrink-0 tabular-nums">
                  {ev.created_at || ev.createdAt ? formatRelativeTime(ev.created_at || ev.createdAt) : ''}
                </span>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'badges' && (
        <div className="rounded-lg border border-border bg-card p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex rounded-md border border-border bg-background p-0.5 self-start">
              {[
                { id: 'card', label: 'Proof-of-Work Card' },
                { id: 'rank', label: 'Rank badge' },
                { id: 'streak', label: 'Streak card' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBadgeType(t.id)}
                  className={cn(
                    'px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer',
                    badgeType === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 self-start">
              {badgeType === 'card' && (
                <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                  {['dark', 'light'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBadgeTheme(t)}
                      className={cn(
                        'px-2.5 py-1.5 rounded text-xs font-medium capitalize transition-colors cursor-pointer',
                        badgeTheme === t ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
              <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                {['markdown', 'html'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setBadgeFormat(f)}
                    className={cn(
                      'px-3 py-1.5 rounded text-xs font-medium capitalize transition-colors cursor-pointer',
                      badgeFormat === f ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-md border border-border bg-background p-8 flex items-center justify-center overflow-x-auto">
            <Image
              src={badgePath}
              alt={`Commity ${badgeType} for ${userHandle}`}
              width={badgeType === 'rank' ? 320 : 460}
              height={badgeType === 'rank' ? 26 : 172}
              unoptimized
              className={badgeType === 'rank' ? 'h-7 w-auto' : 'max-w-full h-auto'}
            />
          </div>

          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 overflow-x-auto whitespace-nowrap px-3 py-2.5 rounded-md border border-border bg-secondary/40 font-mono text-xs text-foreground">
              {badgeSnippet}
            </code>
            <button
              type="button"
              onClick={() => copyText(badgeSnippet, setCopiedBadge)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary shrink-0 cursor-pointer"
            >
              {copiedBadge ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedBadge ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
