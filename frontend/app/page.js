// [Commity Phase 2: Implement] page.js
'use client';

import { useState, useEffect } from 'react';
import { apiService } from './services/api';
import HeroSearch from './components/home/HeroSearch';
import TopDevelopersSection from './components/home/TopDevelopersSection';
import RegionalExplorer from './components/home/RegionalExplorer';
import CompareLauncher from './components/home/CompareLauncher';
import BadgeGenerator from './components/home/BadgeGenerator';
import MethodologyFaq from './components/home/MethodologyFaq';

const DEFAULT_REGIONS = [
  { id: 'all', name: 'Worldwide' },
  { id: 'Pakistan', name: 'Pakistan' },
  { id: 'United States', name: 'United States' },
  { id: 'India', name: 'India' },
  { id: 'Germany', name: 'Germany' },
  { id: 'United Kingdom', name: 'United Kingdom' },
  { id: 'Canada', name: 'Canada' },
  { id: 'Japan', name: 'Japan' },
];

export default function HomePage() {
  const [stats, setStats] = useState(null);
  const [topDevelopers, setTopDevelopers] = useState([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const [activeCountry, setActiveCountry] = useState('all');
  const [countryUsers, setCountryUsers] = useState([]);
  const [isCountryLoading, setIsCountryLoading] = useState(true);
  const [countryError, setCountryError] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setIsInitialLoading(true);
      const [statsRes, lbRes] = await Promise.allSettled([
        apiService.get('/platform/stats'),
        apiService.get('/leaderboard', { limit: 3, category: 'contributions' }),
      ]);

      if (!active) return;

      if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
        setStats(statsRes.value.data);
      }

      if (lbRes.status === 'fulfilled' && lbRes.value?.data) {
        const list = Array.isArray(lbRes.value.data)
          ? lbRes.value.data
          : lbRes.value.data.users || [];
        setTopDevelopers(list.slice(0, 3));
      }

      setIsInitialLoading(false);
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadRegion() {
      setIsCountryLoading(true);
      setCountryError(null);
      try {
        const params = {
          limit: 15,
          category: 'contributions',
          ...(activeCountry !== 'all' ? { location: activeCountry } : {}),
        };
        const res = await apiService.get('/leaderboard', params);
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : res?.data?.users || [];
        setCountryUsers(list);
      } catch (err) {
        if (!active) return;
        setCountryUsers([]);
        setCountryError(err?.message || 'Could not reach leaderboard API.');
      } finally {
        if (active) setIsCountryLoading(false);
      }
    }
    loadRegion();
    return () => {
      active = false;
    };
  }, [activeCountry]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <HeroSearch stats={stats} isLoading={isInitialLoading} />
      <TopDevelopersSection developers={topDevelopers} isLoading={isInitialLoading} />
      <RegionalExplorer
        regions={DEFAULT_REGIONS}
        activeCountry={activeCountry}
        onSelectCountry={setActiveCountry}
        users={countryUsers}
        isLoading={isCountryLoading}
        error={countryError}
      />
      <CompareLauncher />
      <BadgeGenerator />
      <MethodologyFaq />
    </div>
  );
}
