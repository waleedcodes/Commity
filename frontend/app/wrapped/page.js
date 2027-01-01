// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Search, Copy, Check, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';
import { apiService } from '../services/api';
import { SectionHeader, StatTile, RankBadge, EmptyState } from '../components/ui/DataPrimitives';
import { formatNumber } from '../utils/helpers';

function WrappedContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryUser = searchParams?.get('user') || searchParams?.get('username') || '';

  const [username, setUsername] = useState(queryUser || 'waleedcodes');
  const [searchInput, setSearchInput] = useState(queryUser || 'waleedcodes');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [slide, setSlide] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiService.get(`/users/${encodeURIComponent(username)}/wrapped`);
        if (!active) return;
        if (res?.success && res?.data) {
          setData(res.data);
          setSlide(0);
        } else {
          throw new Error(`No wrapped data available for @${username}.`);
        }
      } catch (err) {
        if (!active) return;
        setData(null);
        setError(err?.message || `Unable to load wrapped summary for @${username}.`);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [username]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = searchInput.trim().replace(/^@/, '');
    if (!cleaned) return;
    setUsername(cleaned);
    router.replace(`/wrapped?user=${encodeURIComponent(cleaned)}`);
  };

  const slides = data
    ? [
        {
          kicker: 'Overview',
          headline: `${Number(data.contributions?.total || data.stats?.totalContributions || 0).toLocaleString()} contributions`,
          detail: `Public: ${Number(data.contributions?.public || data.stats?.publicContributions || 0).toLocaleString()} · Private: ${Number(data.contributions?.private || data.stats?.privateContributions || 0).toLocaleString()}`,
        },
        {
          kicker: 'Consistency',
          headline: `${data.streaks?.longest || data.stats?.longestStreak || 0} day longest streak`,
          detail: `Current streak: ${data.streaks?.current || data.stats?.currentStreak || 0} days`,
        },
        {
          kicker: 'Standing',
          headline: data.standings?.countryRank
            ? `#${data.standings.countryRank} in ${data.standings.country || 'Region'}`
            : 'Unranked',
          detail: data.standings?.countryRank
            ? 'Verified non-anomalous cohort ranking'
            : 'Outside Top 256 or below 70-follower threshold',
        },
      ]
    : [];

  const handleCopySummary = async () => {
    if (!data) return;
    const total = Number(data.contributions?.total || data.stats?.totalContributions || 0).toLocaleString();
    const text = `@${username} on Commity — ${total} contributions in the last year.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        kicker="Annual report"
        title="Developer wrapped"
        description="A clean summary card of 365-day verified GitHub activity, streaks, and regional standing."
        action={
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={!data}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy summary'}</span>
          </button>
        }
      />

      <form onSubmit={handleSubmit} className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="GitHub username"
            className="w-full h-9 pl-8 pr-3 rounded-md border border-border bg-card text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>
        <button
          type="submit"
          className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
        >
          Generate
        </button>
      </form>

      {loading ? (
        <div className="rounded-lg border border-border bg-card p-12 text-center font-mono text-xs text-muted-foreground">
          Loading wrapped report for @{username}...
        </div>
      ) : error ? (
        <EmptyState
          icon={Sparkles}
          title="Wrapped report unavailable"
          description={error}
        />
      ) : data && slides[slide] ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-8 sm:p-10 space-y-8">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Image
                  src={data.user?.avatarUrl || `https://github.com/${username}.png?size=96`}
                  alt={username}
                  width={40}
                  height={40}
                  unoptimized
                  className="h-10 w-10 rounded-full border border-border object-cover"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground truncate">
                    {data.user?.name || username}
                  </div>
                  <div className="text-xs font-mono text-muted-foreground">@{username}</div>
                </div>
              </div>
              <RankBadge rank={data.standings?.countryRank} />
            </div>

            <div className="space-y-2 py-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                {slides[slide].kicker}
              </div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight font-mono tabular-nums text-foreground">
                {slides[slide].headline}
              </div>
              <p className="text-sm text-muted-foreground">{slides[slide].detail}</p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <div className="flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlide(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === slide ? 'w-6 bg-foreground' : 'w-1.5 bg-border hover:bg-ring'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={slide === 0}
                  onClick={() => setSlide((s) => Math.max(0, s - 1))}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-border bg-background text-foreground disabled:opacity-30 hover:bg-secondary cursor-pointer"
                  aria-label="Previous slide"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={slide === slides.length - 1}
                  onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-border bg-background text-foreground disabled:opacity-30 hover:bg-secondary cursor-pointer"
                  aria-label="Next slide"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatTile
              label="Total"
              value={formatNumber(data.contributions?.total || data.stats?.totalContributions || 0)}
            />
            <StatTile
              label="Followers"
              value={formatNumber(data.user?.followers || 0)}
            />
            <StatTile
              label="Repos"
              value={formatNumber(data.user?.publicRepos || 0)}
            />
            <StatTile
              label="Profile"
              value={
                <Link href={`/profile/${username}`} className="text-sm font-sans underline underline-offset-4">
                  Open full view
                </Link>
              }
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function WrappedPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 font-mono text-xs text-muted-foreground">
          Loading wrapped report...
        </div>
      }
    >
      <WrappedContent />
    </Suspense>
  );
}
