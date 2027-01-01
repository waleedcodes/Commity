// [Commity Phase 2: Implement] BadgeGenerator.js
'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Copy, Check } from 'lucide-react';
import { SectionHeader } from '../ui/DataPrimitives';

export default function BadgeGenerator() {
  const [username, setUsername] = useState('waleedcodes');
  const [format, setFormat] = useState('markdown');
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState('https://commity.app');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const cleanUser = username.trim().replace(/^@/, '') || 'waleedcodes';
  const badgeUrl = `/api/users/${encodeURIComponent(cleanUser)}/badge.svg`;
  const fullBadgeUrl = `${origin}${badgeUrl}`;
  const profileUrl = `${origin}/profile/${encodeURIComponent(cleanUser)}`;

  const snippet =
    format === 'markdown'
      ? `[![Commity Rank](${fullBadgeUrl})](${profileUrl})`
      : `<a href="${profileUrl}"><img src="${fullBadgeUrl}" alt="Commity Rank for ${cleanUser}" /></a>`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-border space-y-6">
      <SectionHeader
        kicker="README Badge"
        title="Embed live rank status"
        description="Dynamic SVG badge showing verified regional rank and 365-day contribution count. Unqualified accounts render as Unranked."
      />

      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="GitHub username"
            aria-label="Username for README badge"
            className="h-9 w-full sm:w-64 px-3 rounded-md border border-border bg-background text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />

          <div className="inline-flex rounded-md border border-border bg-background p-0.5 self-start sm:self-auto">
            {['markdown', 'html'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFormat(opt)}
                className={`px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                  format === opt
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-border bg-background px-4 py-6 flex items-center justify-center">
          <Image
            src={badgeUrl}
            alt={`Commity badge for ${cleanUser}`}
            width={320}
            height={26}
            unoptimized
            className="h-7 w-auto"
          />
        </div>

        <div className="flex items-center gap-2">
          <code className="flex-1 min-w-0 overflow-x-auto whitespace-nowrap px-3 py-2 rounded-md border border-border bg-secondary/40 font-mono text-xs text-foreground">
            {snippet}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card hover:bg-secondary text-xs font-medium text-foreground shrink-0 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
