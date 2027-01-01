import { useAppPreferences } from '@/theme/ThemeContext';

export function useSettings() {
  const {
    settings,
    ready,
    setTheme,
    setHapticsEnabled,
    setAutoBrightness,
    setNotificationsEnabled,
    setScanAlertsEnabled,
  } = useAppPreferences();
  return {
    settings,
    ready,
    setTheme,
    setHapticsEnabled,
    setAutoBrightness,
    setNotificationsEnabled,
    setScanAlertsEnabled,
  };
}
