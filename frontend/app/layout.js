// [Commity Phase 2: Implement] layout.js
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "./components/Navigation";
import Footer from "./components/Footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: {
    default: "Commity — GitHub Developer Analytics & Rankings",
    template: "%s — Commity",
  },
  description:
    "Verified GitHub developer analytics, regional leaderboards, contribution breakdowns, and README badges powered by GitHub GraphQL.",
  keywords: "GitHub, analytics, developers, leaderboard, contributions, repositories, commits",
  authors: [{ name: "WaleedCodes", url: "https://github.com/waleedcodes" }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Commity',
    title: 'Commity — GitHub Developer Analytics & Rankings',
    description: 'Verified GitHub developer analytics and anti-spam regional rankings.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Commity — GitHub Developer Analytics & Rankings',
    description: 'Verified GitHub developer analytics and anti-spam regional rankings.',
    creator: '@waleedcodes',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};

// Apply saved/preferred theme before paint to prevent light/dark flash
const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-background text-foreground antialiased`}
      >
        <div className="min-h-screen flex flex-col">
          <Navigation />
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
