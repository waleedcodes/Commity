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
