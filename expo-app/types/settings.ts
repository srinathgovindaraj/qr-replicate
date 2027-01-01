export type ThemePreference = 'light' | 'dark' | 'system';

export interface AppSettings {
  theme: ThemePreference;
  hapticsEnabled: boolean;
  autoBrightness: boolean;
  notificationsEnabled: boolean;
  scanAlertsEnabled: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  hapticsEnabled: true,
  autoBrightness: true,
  notificationsEnabled: true,
  scanAlertsEnabled: true,
};
