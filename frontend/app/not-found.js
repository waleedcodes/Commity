// [Commity Phase 2: Implement] not-found.js
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="max-w-md mx-auto px-4 py-28 text-center space-y-4">
      <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Error 404
      </div>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="text-sm text-muted-foreground">
        The route or developer profile you requested could not be located.
      </p>
      <div className="pt-2 flex items-center justify-center gap-2">
        <Link
          href="/"
          className="inline-flex items-center justify-center h-9 px-4 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity"
        >
          Back home
        </Link>
        <Link
          href="/leaderboard"
          className="inline-flex items-center justify-center h-9 px-4 rounded-md border border-border bg-card text-foreground text-xs font-medium hover:bg-secondary transition-colors"
        >
          Leaderboard
        </Link>
      </div>
    </div>
  );
}
