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
