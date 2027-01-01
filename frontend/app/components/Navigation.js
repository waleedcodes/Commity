// [Commity Phase 2: Implement] Navigation.js
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Search, Moon, Sun, Menu, X } from 'lucide-react';
import CommandPalette from './CommandPalette';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { name: 'Overview', href: '/' },
  { name: 'Leaderboard', href: '/leaderboard' },
  { name: 'Developers', href: '/profile' },
  { name: 'Explore OSS', href: '/explore' },
  { name: 'Compare', href: '/analytics' },
  { name: 'Dashboard', href: '/dashboard' },
  { name: 'Wrapped', href: '/wrapped' },
];

export default function Navigation() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState({
    username: 'waleedcodes',
    avatar: 'https://avatars.githubusercontent.com/u/110061477?v=4',
  });
  const pathname = usePathname();

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));

    try {
      const saved = localStorage.getItem('commity_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.username) {
          setCurrentUser({
            username: parsed.username,
            avatar: parsed.avatar || `https://github.com/${parsed.username}.png`,
          });
        }
      }
    } catch {
      // ignore malformed storage
    }

    const handleUserChange = (e) => {
      if (e.detail?.username) {
        setCurrentUser({
          username: e.detail.username,
          avatar: e.detail.avatar || `https://github.com/${e.detail.username}.png`,
        });
      }
    };

    window.addEventListener('commity_user_changed', handleUserChange);
    return () => window.removeEventListener('commity_user_changed', handleUserChange);
  }, []);

  const toggleDarkMode = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('theme', nextDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-foreground text-background font-mono text-xs font-semibold">
              C
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Commity
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors',
                    isActive
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                  )}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPaletteOpen(true)}
              className="hidden sm:flex items-center justify-between w-48 lg:w-56 h-8 px-2.5 rounded-md border border-border bg-card text-xs text-muted-foreground hover:text-foreground hover:border-ring transition-colors cursor-pointer"
              aria-label="Open command search"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Search username...</span>
              </span>
              <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-secondary text-muted-foreground border border-border">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href={`/profile/${currentUser.username}`}
              className="inline-flex items-center gap-1.5 h-8 pl-1 pr-2.5 rounded-md border border-border bg-card hover:border-ring transition-colors"
            >
              <Image
                src={currentUser.avatar}
                alt={currentUser.username}
                width={20}
                height={20}
                unoptimized
                className="h-5 w-5 rounded-full object-cover bg-secondary"
              />
              <span className="hidden lg:inline text-xs font-mono text-foreground max-w-[100px] truncate">
                {currentUser.username}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              className="md:hidden inline-flex items-center justify-center h-8 w-8 rounded-md border border-border text-foreground hover:bg-secondary transition-colors cursor-pointer"
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isMenuOpen && (
          <div className="md:hidden py-3 border-t border-border space-y-2">
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                setIsPaletteOpen(true);
              }}
              className="w-full flex items-center gap-2 h-9 px-3 rounded-md border border-border bg-card text-xs text-muted-foreground"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search GitHub username...</span>
            </button>
            <div className="grid grid-cols-2 gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMenuOpen(false)}
                    className={cn(
                      'px-3 py-2 rounded-md text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                    )}
                  >
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={(shouldOpen) => setIsPaletteOpen(shouldOpen === true)}
        onToggleDarkMode={toggleDarkMode}
      />
    </header>
  );
}
