'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Search,
  ExternalLink,
  GitPullRequest,
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { apiService } from '../services/api';
import { formatRelativeTime, formatNumber } from '../utils/helpers';
import { SectionHeader, StatTile, EmptyState, LoadingRows } from '../components/ui/DataPrimitives';
import { cn } from '@/lib/utils';

const LANGUAGES = ['all', 'TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java'];
const REPO_PRESETS = [
  'waleedcodes/Commity',
  'vercel/next.js',
  'facebook/react',
  'tailwindlabs/tailwindcss',
];

function ExploreContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialTab = searchParams?.get('tab') === 'repo' ? 'repo' : 'issues';

  const [activeTab, setActiveTab] = useState(initialTab);

  // Tab 1: Unclaimed Good First Issues
  const [language, setLanguage] = useState('TypeScript');
  const [issueQuery, setIssueQuery] = useState('');
  const [issues, setIssues] = useState([]);
  const [issuesTotal, setIssuesTotal] = useState(0);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState(null);

  // Tab 2: Repo Health & PR Bottlenecks
  const [repoInput, setRepoInput] = useState(searchParams?.get('repo') || 'vercel/next.js');
  const [repoData, setRepoData] = useState(null);
  const [repoLoading, setRepoLoading] = useState(false);
  const [repoError, setRepoError] = useState(null);

  const loadIssues = useCallback(async (lang = language, q = issueQuery) => {
    setIssuesLoading(true);
    setIssuesError(null);
    try {
      const res = await apiService.get('/explore/issues', {
        language: lang,
        q: q.trim() || undefined,
        limit: 24,
      });
      setIssues(res?.data?.issues || []);
      setIssuesTotal(res?.data?.totalCount || 0);
    } catch (err) {
      setIssues([]);
      setIssuesError(err?.message || 'Unable to load open-source issues.');
    } finally {
      setIssuesLoading(false);
    }
  }, [language, issueQuery]);

  const inspectRepo = useCallback(async (targetRepo = repoInput) => {
    const clean = targetRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    if (!clean.includes('/')) {
      setRepoError('Enter a repository in owner/name format (e.g. vercel/next.js).');
      return;
    }
    setRepoLoading(true);
    setRepoError(null);
    router.replace(`/explore?tab=repo&repo=${encodeURIComponent(clean)}`, { scroll: false });
    try {
      const res = await apiService.get('/analytics/repo', { repo: clean });
      setRepoData(res?.data || null);
    } catch (err) {
      setRepoData(null);
      setRepoError(err?.message || `Failed to inspect ${clean}.`);
    } finally {
      setRepoLoading(false);
    }
  }, [repoInput, router]);

  useEffect(() => {
    if (activeTab === 'issues') {
      loadIssues(language, '');
    } else if (!repoData && !repoLoading) {
      inspectRepo(repoInput);
    }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    router.replace(tab === 'repo' ? '/explore?tab=repo' : '/explore', { scroll: false });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        kicker="Developer Tools"
        title="Open source finder & repo health"
        description="Discover unclaimed good-first-issues (<3 comments) on active repos, or audit any repository's PR velocity, review bottlenecks, and CI workflows."
      />

      {/* Tabs */}
      <div className="border-b border-border flex items-center gap-1">
        {[
          { id: 'issues', label: 'Good First Issues (Unclaimed)' },
          { id: 'repo', label: 'Repo Health & PR Bottlenecks' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabSwitch(tab.id)}
            className={cn(
              'px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer',
              activeTab === tab.id
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GOOD FIRST ISSUES */}
      {activeTab === 'issues' && (
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setLanguage(lang);
                    loadIssues(lang, issueQuery);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer',
                    language === lang
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-ring'
                  )}
                >
                  {lang === 'all' ? 'All stacks' : lang}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadIssues(language, issueQuery);
              }}
              className="flex gap-2"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={issueQuery}
                  onChange={(e) => setIssueQuery(e.target.value)}
                  placeholder="Keyword (e.g. cli, docs, api)"
                  className="h-9 w-full sm:w-56 pl-8 pr-3 rounded-md border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
            <span>
              Filter: label:&quot;good first issue&quot; state:open archived:false comments:&lt;3
            </span>
            {!issuesLoading && <span>{issuesTotal.toLocaleString()} matching issues</span>}
          </div>

          <div className="rounded-lg border border-border bg-card overflow-hidden">
            {issuesLoading ? (
              <LoadingRows count={8} />
            ) : issuesError ? (
              <div className="p-6">
                <EmptyState icon={AlertCircle} title="Search failed" description={issuesError} />
              </div>
            ) : issues.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Search}
                  title="No unclaimed issues found"
                  description="Try broadening the keyword or switching language."
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-secondary/40 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-muted-foreground">
                          {issue.repoFullName}
                        </span>
                        {issue.comments === 0 && (
                          <span className="px-1.5 py-0.5 rounded font-mono text-[10px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            0 comments · unclaimed
                          </span>
                        )}
                        {issue.comments > 0 && (
                          <span className="px-1.5 py-0.5 rounded font-mono text-[10px] border border-border bg-secondary text-muted-foreground">
                            {issue.comments} {issue.comments === 1 ? 'comment' : 'comments'}
                          </span>
                        )}
                      </div>
                      <a
                        href={issue.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-sm font-medium text-foreground hover:underline underline-offset-4 truncate"
                      >
                        #{issue.number} {issue.title}
                      </a>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatRelativeTime(issue.updatedAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRepoInput(issue.repoFullName);
                          handleTabSwitch('repo');
                          inspectRepo(issue.repoFullName);
                        }}
                        className="px-2.5 py-1 rounded border border-border bg-background hover:bg-secondary text-[11px] font-medium text-foreground cursor-pointer"
                      >
                        Audit repo
                      </button>
                      <a
                        href={issue.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-primary-foreground text-[11px] font-medium hover:opacity-90"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REPO HEALTH & PR DIAGNOSTICS */}
      {activeTab === 'repo' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                inspectRepo(repoInput);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="owner/repository (e.g. vercel/next.js)"
                className="flex-1 h-10 px-3 rounded-md border border-border bg-background text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
              <button
                type="submit"
                disabled={repoLoading}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', repoLoading && 'animate-spin')} />
                <span>{repoLoading ? 'Inspecting...' : 'Inspect repo'}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">Presets:</span>
              {REPO_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setRepoInput(preset);
                    inspectRepo(preset);
                  }}
                  className="px-2 py-1 rounded border border-border bg-secondary/50 hover:bg-secondary font-mono text-[11px] text-foreground cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {repoLoading ? (
            <div className="rounded-lg border border-border bg-card p-10 text-center font-mono text-xs text-muted-foreground">
              Querying GraphQL PR metrics and CI workflows...
            </div>
          ) : repoError ? (
            <EmptyState icon={AlertCircle} title="Repository inspection failed" description={repoError} />
          ) : repoData ? (
            <div className="space-y-6">
              {/* Repo overview */}
              <div className="rounded-lg border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={repoData.repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-lg font-mono font-semibold text-foreground hover:underline inline-flex items-center gap-1.5"
                    >
                      <span>{repoData.repo.fullName}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                    </a>
                    {repoData.repo.primaryLanguage && (
                      <span className="px-2 py-0.5 rounded border border-border bg-secondary text-[11px] font-mono">
                        {repoData.repo.primaryLanguage}
                      </span>
                    )}
                    {repoData.repo.license && (
                      <span className="px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-mono">
                        {repoData.repo.license}
                      </span>
                    )}
                  </div>
                  {repoData.repo.description && (
                    <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
                      {repoData.repo.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground shrink-0 tabular-nums">
                  <span>{formatNumber(repoData.repo.stars)} stars</span>
                  <span>{formatNumber(repoData.repo.forks)} forks</span>
                  <span>{repoData.repo.openPRsCount} open PRs</span>
                </div>
              </div>

              {/* PR Bottleneck Diagnostics */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <StatTile
                  label="Median time-to-merge"
                  value={repoData.prDiagnostics.medianMergeHours !== null ? `${repoData.prDiagnostics.medianMergeHours}h` : '—'}
                  meta={`Last ${repoData.prDiagnostics.sampleSize} merged PRs`}
                  accent
                />
                <StatTile
                  label="P90 merge tail"
                  value={repoData.prDiagnostics.p90MergeHours !== null ? `${repoData.prDiagnostics.p90MergeHours}h` : '—'}
                  meta="Slowest 10% PR latency"
                />
                <StatTile
                  label="Avg PR size"
                  value={repoData.prDiagnostics.avgPrLinesChanged !== null ? `${repoData.prDiagnostics.avgPrLinesChanged} LoC` : '—'}
                  meta="Additions + deletions"
                />
                <StatTile
                  label="Unreviewed merges"
                  value={repoData.prDiagnostics.unreviewedMergePct !== null ? `${repoData.prDiagnostics.unreviewedMergePct}%` : '—'}
                  meta="Merged w/o peer review"
                />
                <StatTile
                  label="CI workflows"
                  value={repoData.repo.workflowCount}
                  meta={`${repoData.prDiagnostics.staleOpenPrCount} stale open PRs (>14d)`}
                  className="col-span-2 lg:col-span-1"
                />
              </div>

              {/* Maintainer Readiness Hygiene */}
              {repoData.hygiene && (
                <div className="rounded-lg border border-border bg-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">Maintainer &amp; repository hygiene</span>
                    {repoData.hygiene.latestRelease?.tagName && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Latest release: {repoData.hygiene.latestRelease.tagName}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'README', ok: repoData.hygiene.hasReadme },
                      { label: 'License', ok: repoData.hygiene.hasLicense },
                      { label: 'CONTRIBUTING.md', ok: repoData.hygiene.hasContributing },
                      { label: 'CI Workflows', ok: repoData.hygiene.hasCI },
                      { label: 'Dependabot', ok: repoData.hygiene.hasDependabot },
                      { label: 'Releases', ok: repoData.hygiene.hasRelease },
                    ].map((item) => (
                      <span
                        key={item.label}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-mono',
                          item.ok
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-border bg-secondary/50 text-muted-foreground'
                        )}
                      >
                        <CheckCircle2 className={cn('w-3 h-3', item.ok ? 'opacity-100' : 'opacity-30')} />
                        <span>{item.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Reviewers */}
                <div className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-muted-foreground" />
                      <span>Review load distribution</span>
                    </h3>
                    <span className="text-[11px] font-mono text-muted-foreground">last 30 PRs</span>
                  </div>
                  {repoData.prDiagnostics.topReviewers.length === 0 ? (
                    <div className="p-6 text-xs text-muted-foreground text-center">
                      No peer reviews recorded in the last 30 merged PRs.
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {repoData.prDiagnostics.topReviewers.map((rev) => (
                        <div key={rev.login} className="flex items-center justify-between px-4 py-3 text-xs">
                          <span className="font-mono text-foreground">@{rev.login}</span>
                          <span className="font-mono tabular-nums text-muted-foreground">
                            {rev.count} PRs reviewed
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Stale Open PRs */}
                <div className="rounded-lg border border-border bg-card overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span>Stale open PRs (&gt;14d idle)</span>
                    </h3>
                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      {repoData.prDiagnostics.staleOpenPrCount} found
                    </span>
                  </div>
                  {repoData.prDiagnostics.staleOpenPRs.length === 0 ? (
                    <div className="p-6 text-xs text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>No stale open pull requests in recent queue.</span>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {repoData.prDiagnostics.staleOpenPRs.map((pr) => (
                        <a
                          key={pr.number}
                          href={pr.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-secondary/40 transition-colors"
                        >
                          <span className="truncate text-foreground font-medium">
                            <span className="font-mono text-muted-foreground mr-1.5">#{pr.number}</span>
                            {pr.title}
                          </span>
                          <span className="font-mono text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                            {pr.daysIdle}d idle
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 font-mono text-xs text-muted-foreground">
          Loading developer tools...
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
