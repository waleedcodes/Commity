'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import { formatNumber } from '@/app/utils/helpers';

const SAMPLE_HANDLES = ['waleedcodes', 'farhanashrafdev', 'antfu', 'torvalds', 'sindresorhus'];

export default function HeroSearch({ stats, isLoading }) {
  const [query, setQuery] = useState('');
  const router = useRouter();

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = query.trim().replace(/^@/, '');
    if (cleaned) {
      router.push(`/profile/${encodeURIComponent(cleaned)}`);
    }
  };

  const metrics = [
    {
      label: 'Indexed developers',
      value: isLoading ? '—' : stats?.indexedDevelopers ? Number(stats.indexedDevelopers).toLocaleString() : '—',
    },
    {
      label: 'Repositories tracked',
      value: isLoading ? '—' : stats?.totalRepositories ? formatNumber(stats.totalRepositories) : '—',
    },
    {
      label: 'Contributions analyzed',
      value: isLoading ? '—' : stats?.totalContributions ? formatNumber(stats.totalContributions) : '—',
    },
    {
      label: 'Ranking threshold',
