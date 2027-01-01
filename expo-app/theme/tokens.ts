import { Platform } from 'react-native';

export const PALETTE = {
  primary: '#2563EB',
  primaryPressed: '#1D4ED8',
  primarySoftLight: '#EFF6FF',
  primarySoftDark: '#172554',

  ink: '#111827',
  inkPressed: '#1F2937',

  lightBg: '#FFFFFF',
  lightSurface: '#F5F6F8',
  lightSurfaceElevated: '#FFFFFF',
  lightSurfaceMuted: '#ECEEF2',
  lightBorder: 'rgba(17, 24, 39, 0.06)',
  lightTextPrimary: '#111827',
  lightTextSecondary: '#6B7280',

  darkBg: '#0B0F17',
  darkSurface: '#151B26',
  darkSurfaceElevated: '#1B2332',
  darkSurfaceMuted: '#222B3B',
  darkBorder: 'rgba(255, 255, 255, 0.08)',
  darkTextPrimary: '#F8FAFC',
  darkTextSecondary: '#94A3B8',

  success: '#0E9F6E',
  successSoftLight: '#E8F7F0',
  successSoftDark: '#062E22',

  error: '#DC2626',
  errorSoftLight: '#FEF2F2',
  errorSoftDark: '#450A0A',

  warning: '#D97706',
  warningSoftLight: '#FFFBEB',
  warningSoftDark: '#451A03',

  pureWhite: '#FFFFFF',
  pureBlack: '#000000',
} as const;

export const SPACING = {
  unit: 8,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const RADIUS = {
  sm: 10,
  button: 14,
  tile: 16,
  card: 20,
  group: 24,
  pill: 999,
} as const;

export const TOUCH_TARGET = {
  min: 44,
  buttonHeight: 52,
  compactHeight: 44,
} as const;

export const FONT_FAMILY = {
  regular: Platform.select({
    web: 'Inter_400Regular, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    default: 'Inter_400Regular',
  }) as string,
  medium: Platform.select({
    web: 'Inter_500Medium, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    default: 'Inter_500Medium',
  }) as string,
  semiBold: Platform.select({
    web: 'Inter_600SemiBold, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    default: 'Inter_600SemiBold',
  }) as string,
  bold: Platform.select({
    web: 'Inter_700Bold, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    default: 'Inter_700Bold',
  }) as string,
} as const;

export interface ThemeColors {
  isDark: boolean;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  inkAction: string;
  inkActionText: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabActivePill: string;
  textPrimary: string;
  textSecondary: string;
  success: string;
  successSoft: string;
  error: string;
  errorSoft: string;
  warning: string;
  warningSoft: string;
  qrForeground: string;
  qrBackground: string;
}

export const LIGHT_COLORS: ThemeColors = {
  isDark: false,
  primary: PALETTE.primary,
  primaryPressed: PALETTE.primaryPressed,
  primarySoft: PALETTE.primarySoftLight,
  onPrimary: PALETTE.pureWhite,
  inkAction: PALETTE.ink,
  inkActionText: PALETTE.pureWhite,
  background: PALETTE.lightBg,
  surface: PALETTE.lightSurface,
  surfaceElevated: PALETTE.lightSurfaceElevated,
  surfaceMuted: PALETTE.lightSurfaceMuted,
  border: PALETTE.lightBorder,
  tabBarBg: 'rgba(255, 255, 255, 0.90)',
  tabBarBorder: 'rgba(17, 24, 39, 0.08)',
  tabActivePill: 'rgba(17, 24, 39, 0.075)',
  textPrimary: PALETTE.lightTextPrimary,
  textSecondary: PALETTE.lightTextSecondary,
  success: PALETTE.success,
  successSoft: PALETTE.successSoftLight,
  error: PALETTE.error,
  errorSoft: PALETTE.errorSoftLight,
  warning: PALETTE.warning,
  warningSoft: PALETTE.warningSoftLight,
  qrForeground: PALETTE.pureBlack,
  qrBackground: PALETTE.pureWhite,
};

export const DARK_COLORS: ThemeColors = {
  isDark: true,
  primary: PALETTE.primary,
  primaryPressed: PALETTE.primaryPressed,
  primarySoft: PALETTE.primarySoftDark,
  onPrimary: PALETTE.pureWhite,
  inkAction: '#F8FAFC',
  inkActionText: '#0B0F17',
  background: PALETTE.darkBg,
  surface: PALETTE.darkSurface,
  surfaceElevated: PALETTE.darkSurfaceElevated,
  surfaceMuted: PALETTE.darkSurfaceMuted,
  border: PALETTE.darkBorder,
  tabBarBg: 'rgba(21, 27, 38, 0.92)',
  tabBarBorder: 'rgba(255, 255, 255, 0.10)',
  tabActivePill: 'rgba(255, 255, 255, 0.12)',
  textPrimary: PALETTE.darkTextPrimary,
  textSecondary: PALETTE.darkTextSecondary,
  success: '#22C55E',
  successSoft: PALETTE.successSoftDark,
  error: '#EF4444',
  errorSoft: PALETTE.errorSoftDark,
  warning: '#F59E0B',
  warningSoft: PALETTE.warningSoftDark,
  qrForeground: PALETTE.pureBlack,
  qrBackground: PALETTE.pureWhite,
};

export const TYPOGRAPHY = {
  heroNumber: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -1.1,
  },
  display: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
  },
  heading: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.25,
  },
  body: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyMedium: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 15,
    lineHeight: 21,
  },
  button: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
  caption: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  captionMedium: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  label: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  },
} as const;

/** Safe extra bottom scroll padding so content clears the floating glass tab bar. */
export const FLOATING_TAB_CLEARANCE = 112;
