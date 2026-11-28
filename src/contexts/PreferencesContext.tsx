import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Preferences } from '@/types';
import { settingsService } from '@/services/settingsService';
import { useMediaQuery } from '@/hooks/useUtils';

interface PreferencesContextValue {
  prefs: Preferences;
  isDark: boolean;
  update: (patch: Partial<Preferences>) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(() => settingsService.getPreferences());
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const isDark = prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    if (prefs.accent === 'azul') delete root.dataset.accent;
    else root.dataset.accent = prefs.accent;
    root.dataset.density = prefs.density;
  }, [isDark, prefs.accent, prefs.density]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      prefs,
      isDark,
      update: (patch) =>
        setPrefs((current) => {
          const next = { ...current, ...patch };
          settingsService.savePreferences(next);
          return next;
        }),
    }),
    [prefs, isDark],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences precisa estar dentro de <PreferencesProvider>');
  return ctx;
}
