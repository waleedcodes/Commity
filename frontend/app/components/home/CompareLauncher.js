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

