import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';

import { loadSettings, saveSetting } from '@/database/settingsRepository';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from '@/theme/tokens';
import { type AppSettings, DEFAULT_SETTINGS, type ThemePreference } from '@/types/settings';

interface AppPreferencesContextValue {
  colors: ThemeColors;
  isDark: boolean;
  settings: AppSettings;
  ready: boolean;
  setTheme: (theme: ThemePreference) => Promise<void>;
  setHapticsEnabled: (enabled: boolean) => Promise<void>;
  setAutoBrightness: (enabled: boolean) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  setScanAlertsEnabled: (enabled: boolean) => Promise<void>;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    loadSettings()
      .then((loaded) => {
        if (active) {
          setSettings(loaded);
        }
      })
      .catch(() => {
        // Keep defaults if storage fails to initialize
      })
      .finally(() => {
        if (active) {
          setReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSetting = useCallback(
    async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
      try {
        await saveSetting(key, value);
      } catch {
        // Best-effort persistence
      }
    },
    []
  );

  const setTheme = useCallback(
    (theme: ThemePreference) => updateSetting('theme', theme),
    [updateSetting]
  );

  const setHapticsEnabled = useCallback(
    (enabled: boolean) => updateSetting('hapticsEnabled', enabled),
    [updateSetting]
  );

  const setAutoBrightness = useCallback(
    (enabled: boolean) => updateSetting('autoBrightness', enabled),
    [updateSetting]
  );

  const setNotificationsEnabled = useCallback(
    (enabled: boolean) => updateSetting('notificationsEnabled', enabled),
    [updateSetting]
  );

  const setScanAlertsEnabled = useCallback(
    (enabled: boolean) => updateSetting('scanAlertsEnabled', enabled),
    [updateSetting]
  );

  const isDark =
    settings.theme === 'dark'
      ? true
      : settings.theme === 'light'
        ? false
        : systemScheme === 'dark';

  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      colors,
      isDark,
      settings,
      ready,
      setTheme,
      setHapticsEnabled,
      setAutoBrightness,
      setNotificationsEnabled,
      setScanAlertsEnabled,
    }),
    [
      colors,
      isDark,
      settings,
      ready,
      setTheme,
      setHapticsEnabled,
      setAutoBrightness,
      setNotificationsEnabled,
      setScanAlertsEnabled,
    ]
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within ThemeProvider');
  }
  return ctx;
}
