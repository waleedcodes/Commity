'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Copy, Check, Play, Terminal } from 'lucide-react';
import { apiService } from '../services/api';
import { SectionHeader } from '../components/ui/DataPrimitives';
import { cn } from '@/lib/utils';

const ENDPOINTS = [
  {
    id: 'profile',
    method: 'GET',
    path: '/api/users/waleedcodes',
    title: 'Developer Profile & Standings',
    desc: 'Returns verified 365-day public/private contributions, streaks, languages, and anti-spam filtered regional rank.',
  },
  {
    id: 'audit',
    method: 'GET',
    path: '/api/users/waleedcodes/audit',
    title: 'Portfolio Audit & Engineering Signals',
    desc: 'Returns collaboration ratio, weekly consistency, 52-week calendar, showcase repos, and missing docs/license/topics audit.',
  },
  {
    id: 'repo',
    method: 'GET',
    path: '/api/analytics/repo?repo=waleedcodes/Commity',
    title: 'Repository Health & PR Diagnostics',
    desc: 'Returns median/P90 merge latency, avg PR lines changed, unreviewed merge %, stale open PRs, CI workflows, and hygiene flags.',
  },
  {
    id: 'issues',
    method: 'GET',
    path: '/api/explore/issues?language=TypeScript&limit=5',
    title: 'Unclaimed Good First Issues',
    desc: 'Returns active open issues labeled "good first issue" with fewer than 3 comments.',
  },
  {
    id: 'leaderboard',
    method: 'GET',
    path: '/api/leaderboard?location=Pakistan&limit=5',
    title: 'Regional Leaderboard',
    desc: 'Returns top ranked developers filtered against automated commit anomalies and <70 follower accounts.',
  },
];

export default function DevelopersApiPage() {
  const [selected, setSelected] = useState(ENDPOINTS[0]);
  const [origin, setOrigin] = useState('https://commity.app');
  const [responseJson, setResponseJson] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [snippetTab, setSnippetTab] = useState('curl');
  const [copiedCode, setCopiedCode] = useState(false);

  const [svgUser, setSvgUser] = useState('waleedcodes');
  const [svgTheme, setSvgTheme] = useState('dark');
  const [copiedSvg, setCopiedSvg] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const runEndpoint = async (ep = selected) => {
    setLoading(true);
    setError(null);
    try {
      const apiPath = ep.path.replace(/^\/api/, '');
      const res = await apiService.get(apiPath);
      setResponseJson(JSON.stringify(res, null, 2));
    } catch (err) {
      setResponseJson(null);
      setError(err?.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runEndpoint(selected);
  }, [selected.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const fullUrl = `${origin}${selected.path}`;
  const codeSnippet =
    snippetTab === 'curl'
      ? `curl -s "${fullUrl}" | jq .`
      : `const res = await fetch("${fullUrl}", { next: { revalidate: 300 } });\nconst { data } = await res.json();`;

  const cleanSvgUser = svgUser.trim().replace(/^@/, '') || 'waleedcodes';
  const cardPath = `/api/users/${encodeURIComponent(cleanSvgUser)}/card.svg?theme=${svgTheme}`;
  const cardMarkdown = `[![${cleanSvgUser} Commity Card](${origin}${cardPath})](${origin}/profile/${encodeURIComponent(cleanSvgUser)})`;

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <SectionHeader
        kicker="Developer API"
        title="Public JSON API & README embeds"
        description="Use Commity inside your portfolio, CLI tools, or README without managing GitHub OAuth or rate limits. All GET endpoints are cached and single-flight deduplicated."
      />

      {/* Interactive API Playground */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2">
          {ENDPOINTS.map((ep) => {
            const active = ep.id === selected.id;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => setSelected(ep)}
                className={cn(
                  'w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer space-y-1',
                  active
                    ? 'border-foreground bg-card'
                    : 'border-border bg-card/50 hover:border-ring'
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                    {ep.method}
                  </span>
                  <span className="font-mono text-xs text-foreground truncate">{ep.path}</span>
                </div>
                <div className="text-xs font-medium text-foreground">{ep.title}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">{ep.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 rounded-lg border border-border bg-card overflow-hidden flex flex-col">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-secondary/30">
            <div className="flex items-center gap-2 min-w-0">
              <Terminal className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span className="font-mono text-xs text-foreground truncate">{selected.path}</span>
            </div>
            <button
              type="button"
              onClick={() => runEndpoint(selected)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded bg-primary text-primary-foreground text-[11px] font-medium hover:opacity-90 disabled:opacity-60 shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>{loading ? 'Running...' : 'Test live'}</span>
            </button>
          </div>

          <div className="px-4 py-3 border-b border-border space-y-2">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded border border-border bg-background p-0.5">
                {['curl', 'javascript'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSnippetTab(t)}
                    className={cn(
                      'px-2.5 py-0.5 rounded text-[11px] font-mono cursor-pointer',
                      snippetTab === t ? 'bg-secondary text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => copyText(codeSnippet, setCopiedCode)}
                className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {copiedCode ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCode ? 'Copied' : 'Copy snippet'}</span>
              </button>
            </div>
            <pre className="p-2.5 rounded border border-border bg-background font-mono text-[11px] text-foreground overflow-x-auto">
              {codeSnippet}
            </pre>
          </div>

          <div className="flex-1 p-4 bg-background/50 overflow-auto max-h-[380px]">
            {loading ? (
              <div className="text-xs font-mono text-muted-foreground">Fetching live JSON...</div>
            ) : error ? (
              <div className="text-xs font-mono text-red-500">{error}</div>
            ) : (
              <pre className="font-mono text-[11px] text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">
                {responseJson}
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* Proof-of-Work SVG Card Generator */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Proof-of-Work SVG Card</h2>
            <p className="text-xs text-muted-foreground">
              Embeds 365-day total, public split, PRs &amp; reviews, followers, stack, and regional rank.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={svgUser}
              onChange={(e) => setSvgUser(e.target.value)}
              placeholder="GitHub username"
              className="h-8 w-44 px-2.5 rounded-md border border-border bg-background text-xs font-mono text-foreground focus:outline-none"
            />
            <div className="inline-flex rounded-md border border-border bg-background p-0.5">
              {['dark', 'light'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSvgTheme(t)}
                  className={cn(
                    'px-2.5 py-1 rounded text-[11px] font-medium capitalize cursor-pointer',
                    svgTheme === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-md border border-border bg-background p-6 flex items-center justify-center overflow-x-auto">
          <Image
            src={cardPath}
            alt={`${cleanSvgUser} Commity Proof-of-Work Card`}
            width={460}
            height={172}
            unoptimized
            className="max-w-full h-auto"
          />
        </div>

        <div className="flex items-center gap-2">
          <code className="flex-1 min-w-0 overflow-x-auto whitespace-nowrap px-3 py-2 rounded-md border border-border bg-secondary/40 font-mono text-xs text-foreground">
            {cardMarkdown}
          </code>
          <button
            type="button"
            onClick={() => copyText(cardMarkdown, setCopiedSvg)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card hover:bg-secondary text-xs font-medium text-foreground shrink-0 cursor-pointer"
          >
            {copiedSvg ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSvg ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
