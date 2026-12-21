'use client';

import Link from 'next/link';
import { SectionHeader } from '../ui/DataPrimitives';
import { formatNumber } from '@/app/utils/helpers';

export default function TopDevelopersSection({ developers, isLoading }) {
  if (!isLoading && (!developers || developers.length === 0)) {
    return null;
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 space-y-6">
      <SectionHeader
        kicker="Highlights"
        title="Top verified contributors"
        description="Leading non-anomalous individual accounts ordered by total 365-day contributions."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-5 space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-secondary" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 w-28 rounded bg-secondary" />
                    <div className="h-3 w-20 rounded bg-secondary" />
                  </div>
                </div>
                <div className="h-10 rounded bg-secondary" />
              </div>
