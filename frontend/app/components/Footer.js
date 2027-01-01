// [Commity Phase 2: Implement] Footer.js
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-foreground text-background font-mono text-[11px] font-semibold">
                C
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Commity
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Autonomous GitHub GraphQL analytics and anti-spam regional rankings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <Link href="/leaderboard" className="hover:text-foreground transition-colors">
              Leaderboard
            </Link>
            <Link href="/profile" className="hover:text-foreground transition-colors">
              Directory
            </Link>
            <Link href="/explore" className="hover:text-foreground transition-colors">
              Explore OSS
            </Link>
            <Link href="/developers" className="hover:text-foreground transition-colors">
              API &amp; Embeds
            </Link>
            <Link href="/analytics" className="hover:text-foreground transition-colors">
              Compare
            </Link>
            <Link href="/wrapped" className="hover:text-foreground transition-colors">
              Wrapped
            </Link>
            <a
              href="https://github.com/waleedcodes/Commity"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              Source
            </a>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>&copy; {new Date().getFullYear()} Commity</span>
          <span>
            Maintained by{' '}
            <a
              href="https://github.com/waleedcodes"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground hover:underline underline-offset-4"
            >
              @waleedcodes
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
