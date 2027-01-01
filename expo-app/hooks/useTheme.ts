import { useAppPreferences } from '@/theme/ThemeContext';

export function useTheme() {
  const { colors, isDark, settings, setTheme } = useAppPreferences();
  return { colors, isDark, themePreference: settings.theme, setTheme };
}
