'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SectionHeader } from '../ui/DataPrimitives';
import { cn } from '@/lib/utils';

const FAQS = [
  {
    q: 'How are contributions counted?',
    a: 'Commity queries GitHub GraphQL contributionCalendar directly, capturing 365 days of public and restricted private contributions without double-counting restrictedContributionsCount.',
  },
  {
    q: 'How does anti-spam ranking work?',
    a: 'Regional leaderboards require a minimum of 70 followers and exclude accounts with anomalous commit bursts (>30,000 commits with fewer than 200 followers, or >200,000 annual contributions). Unqualified accounts display as Unranked rather than receiving synthetic local ranks.',
  },
  {
    q: 'Why does Commity avoid relying on committers.top?',
    a: 'Third-party static leaderboards frequently stall for weeks. Commity discovers regional candidates directly from GitHub, queries GraphQL metrics in batches, and stores timestamped RankingSnapshot documents.',
  },
  {
    q: 'How are rankings cached for scalability?',
    a: 'API responses use TTL caching, in-flight request deduplication, clamped pagination, and indexed MongoDB aggregations with pooled serverless connections.',
  },
];

export default function MethodologyFaq() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-border space-y-6">
      <SectionHeader
        kicker="Methodology"
        title="How rankings stay accurate"
      />

      <div className="rounded-lg border border-border bg-card divide-y divide-border overflow-hidden">
        {FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-secondary/40 transition-colors cursor-pointer"
              >
                <span className="text-sm font-medium text-foreground">{item.q}</span>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-muted-foreground shrink-0 transition-transform',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed max-w-3xl">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
