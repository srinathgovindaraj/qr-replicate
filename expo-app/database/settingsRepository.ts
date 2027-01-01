import { getDatabase } from '@/database/sqlite';
import { type AppSettings, DEFAULT_SETTINGS, type ThemePreference } from '@/types/settings';

interface SettingRow {
  key: string;
  value: string;
}

const KEYS = {
  theme: 'theme',
  hapticsEnabled: 'haptics_enabled',
  autoBrightness: 'auto_brightness',
  notificationsEnabled: 'notifications_enabled',
  scanAlertsEnabled: 'scan_alerts_enabled',
} as const;

function parseTheme(value: string | undefined): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return DEFAULT_SETTINGS.theme;
}

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return fallback;
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<SettingRow>('SELECT key, value FROM settings;');
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }
  return {
    theme: parseTheme(map.get(KEYS.theme)),
    hapticsEnabled: parseBool(map.get(KEYS.hapticsEnabled), DEFAULT_SETTINGS.hapticsEnabled),
    autoBrightness: parseBool(map.get(KEYS.autoBrightness), DEFAULT_SETTINGS.autoBrightness),
    notificationsEnabled: parseBool(
      map.get(KEYS.notificationsEnabled),
      DEFAULT_SETTINGS.notificationsEnabled
    ),
    scanAlertsEnabled: parseBool(
      map.get(KEYS.scanAlertsEnabled),
      DEFAULT_SETTINGS.scanAlertsEnabled
    ),
  };
}

export async function saveSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K]
): Promise<void> {
  const db = await getDatabase();
  const dbKey = KEYS[key];
  const serialized = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    [dbKey, serialized]
  );
}
