import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { cmsService, type SiteSettingsBundle } from '../services/apiServices';
import type { NavItem } from '../types';

interface SiteContextValue {
  settings: SiteSettingsBundle | null;
  navigation: NavItem[];
  loading: boolean;
  error: string | null;
  refreshSite: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettingsBundle | null>(null);
  const [navigation, setNavigation] = useState<NavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSite = useCallback(async () => {
    try {
      setError(null);
      const [settingsData, navData] = await Promise.all([
        cmsService.getSettings(),
        cmsService.getNavigation(false),
      ]);
      setSettings(settingsData);
      setNavigation(navData);
      if (settingsData?.general?.siteName) {
        document.title = `${settingsData.general.siteName} — ${settingsData.general.tagline || 'Online Services'}`;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load site configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSite();
  }, [refreshSite]);

  return (
    <SiteContext.Provider value={{ settings, navigation, loading, error, refreshSite }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used within SiteProvider');
  return ctx;
}
