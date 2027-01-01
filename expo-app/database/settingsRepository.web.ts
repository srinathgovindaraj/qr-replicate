import { type AppSettings, DEFAULT_SETTINGS, type ThemePreference } from '@/types/settings';

const STORAGE_KEY = 'qr_replicate_settings_v1';

function readMap(): Partial<AppSettings> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<AppSettings>;
  } catch {
    return {};
  }
}

export async function loadSettings(): Promise<AppSettings> {
  const saved = readMap();
  const theme: ThemePreference =
    saved.theme === 'light' || saved.theme === 'dark' || saved.theme === 'system'
      ? saved.theme
      : DEFAULT_SETTINGS.theme;
  return {
    theme,
    hapticsEnabled:
      typeof saved.hapticsEnabled === 'boolean'
        ? saved.hapticsEnabled
        : DEFAULT_SETTINGS.hapticsEnabled,
    autoBrightness:
      typeof saved.autoBrightness === 'boolean'
        ? saved.autoBrightness
        : DEFAULT_SETTINGS.autoBrightness,
    notificationsEnabled:
      typeof saved.notificationsEnabled === 'boolean'
        ? saved.notificationsEnabled
        : DEFAULT_SETTINGS.notificationsEnabled,
    scanAlertsEnabled:
      typeof saved.scanAlertsEnabled === 'boolean'
        ? saved.scanAlertsEnabled
        : DEFAULT_SETTINGS.scanAlertsEnabled,
  };
}

export async function saveSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K]
): Promise<void> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const current = await loadSettings();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, [key]: value }));
  } catch {
    // Ignore quota/storage errors in restricted browsers
  }
}
