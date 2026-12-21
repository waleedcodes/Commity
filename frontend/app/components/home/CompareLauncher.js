'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { SectionHeader } from '../ui/DataPrimitives';

const PRESET_PAIRS = [
  { u1: 'waleedcodes', u2: 'farhanashrafdev', label: 'waleedcodes vs farhanashrafdev' },
  { u1: 'antfu', u2: 'yyx990803', label: 'antfu vs yyx990803' },
  { u1: 'sindresorhus', u2: 'torvalds', label: 'sindresorhus vs torvalds' },
];

export default function CompareLauncher() {
  const [userA, setUserA] = useState('waleedcodes');
  const [userB, setUserB] = useState('farhanashrafdev');
  const router = useRouter();

  const handleSubmit = (e) => {
    e.preventDefault();
    const a = userA.trim().replace(/^@/, '');
    const b = userB.trim().replace(/^@/, '');
    if (a && b) {
      router.push(`/analytics?u1=${encodeURIComponent(a)}&u2=${encodeURIComponent(b)}`);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-border space-y-6">
      <SectionHeader
        kicker="Comparison"
        title="Compare two engineers"
        description="Analyze contribution volume, public/private split, followers, repositories, and language overlap side-by-side."
      />

      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-7 gap-3 items-center">
          <input
            type="text"
            value={userA}
            onChange={(e) => setUserA(e.target.value)}
            placeholder="First username"
            aria-label="First GitHub username"
            className="sm:col-span-3 h-10 px-3 rounded-md border border-border bg-background text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <input
            type="text"
            value={userB}
            onChange={(e) => setUserB(e.target.value)}
            placeholder="Second username"
            aria-label="Second GitHub username"
            className="sm:col-span-3 h-10 px-3 rounded-md border border-border bg-background text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <button
            type="submit"
            className="sm:col-span-1 inline-flex items-center justify-center gap-1 h-10 px-4 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span>Compare</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Presets:</span>
          {PRESET_PAIRS.map((pair) => (
            <button
              key={pair.label}
              type="button"
              onClick={() => {
                setUserA(pair.u1);
                setUserB(pair.u2);
              }}
              className="px-2 py-1 rounded border border-border bg-secondary/50 hover:bg-secondary font-mono text-[11px] text-foreground transition-colors cursor-pointer"
            >
              {pair.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
