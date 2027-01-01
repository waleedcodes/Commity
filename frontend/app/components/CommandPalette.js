// [Commity Phase 2: Implement] CommandPalette.js
'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Search,
  Users,
  Trophy,
  GitCompareArrows,
  LayoutDashboard,
  Home,
  ArrowRight,
  Sun,
  Moon,
  X,
  Sparkles,
  Compass,
  Terminal,
} from 'lucide-react';

const QUICK_DEVELOPERS = [
  { username: 'waleedcodes', name: 'Waleed Ishfaq', meta: 'Pakistan' },
  { username: 'farhanashrafdev', name: 'Farhan Ashraf', meta: 'Pakistan' },
  { username: 'mubaidr', name: 'Muhammad Ubaid Raza', meta: 'Pakistan' },
  { username: 'torvalds', name: 'Linus Torvalds', meta: 'United States' },
  { username: 'sindresorhus', name: 'Sindre Sorhus', meta: 'Open Source' },
  { username: 'antfu', name: 'Anthony Fu', meta: 'TypeScript' },
  { username: 'yyx990803', name: 'Evan You', meta: 'Vite / Vue' },
  { username: 'shadcn', name: 'shadcn', meta: 'UI Systems' },
];

const PLATFORM_NAV = [
  { name: 'Overview', href: '/', icon: Home, desc: 'Platform summary and live explorer' },
  { name: 'Leaderboard', href: '/leaderboard', icon: Trophy, desc: 'Verified regional rankings' },
  { name: 'Developers', href: '/profile', icon: Users, desc: 'Directory filtered by country and stack' },
  { name: 'Explore OSS', href: '/explore', icon: Compass, desc: 'Unclaimed good-first-issues & repo PR health' },
  { name: 'Developer API', href: '/developers', icon: Terminal, desc: 'Public JSON endpoints & SVG embed cards' },
  { name: 'Compare', href: '/analytics', icon: GitCompareArrows, desc: 'Side-by-side developer metrics' },
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, desc: 'System metrics and activity' },
  { name: 'Wrapped', href: '/wrapped', icon: Sparkles, desc: 'Annual contribution report' },
];

export default function CommandPalette({ isOpen, onClose, onToggleDarkMode }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      const timer = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onClose(!isOpen);
      } else if (e.key === 'Escape' && isOpen) {
        onClose(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const trimmed = query.trim().replace(/^@/, '');

  const filteredDevs = useMemo(() => {
    const q = trimmed.toLowerCase();
    if (!q) return QUICK_DEVELOPERS.slice(0, 6);
    return QUICK_DEVELOPERS.filter(
      (d) =>
        d.username.toLowerCase().includes(q) ||
        d.name.toLowerCase().includes(q) ||
        d.meta.toLowerCase().includes(q)
    );
  }, [trimmed]);

  const filteredNav = useMemo(() => {
    const q = trimmed.toLowerCase();
    if (!q) return PLATFORM_NAV;
    return PLATFORM_NAV.filter(
      (n) => n.name.toLowerCase().includes(q) || n.desc.toLowerCase().includes(q)
    );
  }, [trimmed]);

  if (!isOpen) return null;

  const navigate = (href) => {
    router.push(href);
    onClose(false);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4 bg-black/60 backdrop-blur-xs"
      onClick={() => onClose(false)}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed) navigate(`/profile/${encodeURIComponent(trimmed)}`);
          }}
          className="flex items-center gap-2.5 px-3.5 h-12 border-b border-border"
        >
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to @username or page..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onClose(false)}
            className="inline-flex items-center justify-center h-6 w-6 rounded text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {trimmed && (
            <button
              type="button"
              onClick={() => navigate(`/profile/${encodeURIComponent(trimmed)}`)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-md bg-secondary/70 hover:bg-secondary text-left transition-colors cursor-pointer"
            >
              <span className="text-xs font-medium text-foreground">
                Open GitHub profile <span className="font-mono text-emerald-600 dark:text-emerald-400">@{trimmed}</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          )}

          {filteredNav.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Pages
              </div>
              <div className="space-y-0.5">
                {filteredNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-secondary text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="text-xs font-medium text-foreground">{item.name}</span>
                        <span className="text-xs text-muted-foreground hidden sm:inline">{item.desc}</span>
                      </span>
                      <ArrowRight className="w-3 h-3 text-muted-foreground" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredDevs.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Developers
              </div>
              <div className="space-y-0.5">
                {filteredDevs.map((dev) => (
                  <button
                    key={dev.username}
                    type="button"
                    onClick={() => navigate(`/profile/${dev.username}`)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-secondary text-left transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Image
                        src={`https://github.com/${dev.username}.png?size=48`}
                        alt={dev.username}
                        width={20}
                        height={20}
                        unoptimized
                        className="h-5 w-5 rounded-full object-cover bg-secondary"
                      />
                      <span className="text-xs font-medium text-foreground">{dev.name}</span>
                      <span className="text-xs font-mono text-muted-foreground">@{dev.username}</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground">{dev.meta}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-1 border-t border-border">
            <button
              type="button"
              onClick={() => {
                if (typeof onToggleDarkMode === 'function') onToggleDarkMode();
                onClose(false);
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-md hover:bg-secondary text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-xs text-foreground">
                <Sun className="w-3.5 h-3.5 hidden dark:inline text-muted-foreground" />
                <Moon className="w-3.5 h-3.5 dark:hidden text-muted-foreground" />
                <span>Toggle appearance</span>
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">theme</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
