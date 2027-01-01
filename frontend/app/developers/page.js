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

