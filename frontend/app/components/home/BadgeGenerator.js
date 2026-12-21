'use client';

import { useState, useEffect } from 'react';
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
