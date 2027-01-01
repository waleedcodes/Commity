'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils';

const INTENSITY_CLASSES = [
  'bg-secondary/80 border-border/40',
  'bg-emerald-500/25 border-emerald-500/30',
  'bg-emerald-500/50 border-emerald-500/40',
  'bg-emerald-500/75 border-emerald-500/60',
  'bg-emerald-500 border-emerald-400',
];

function getLevel(count, maxCount) {
  if (!count || count <= 0) return 0;
  if (maxCount <= 4) return Math.min(4, count);
  const ratio = count / maxCount;
  if (ratio < 0.25) return 1;
  if (ratio < 0.5) return 2;
  if (ratio < 0.75) return 3;
  return 4;
}

export default function ContributionHeatmap({ calendar = [], signals = null }) {
  const { weeks, maxCount, activeDays } = useMemo(() => {
    const days = Array.isArray(calendar) ? calendar : [];
    const grouped = [];
    let max = 0;
    let active = 0;

    for (const d of days) {
      const c = d?.contributionCount ?? d?.count ?? 0;
