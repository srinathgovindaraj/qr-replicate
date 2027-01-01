import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export type StatusTone = 'success' | 'error' | 'warning' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  icon?: React.ReactNode;
}

export function StatusBadge({ label, tone, icon }: StatusBadgeProps) {
  const { colors } = useTheme();

  const palette = (() => {
    switch (tone) {
      case 'success':
        return { bg: colors.successSoft, fg: colors.success };
      case 'error':
        return { bg: colors.errorSoft, fg: colors.error };
      case 'warning':
        return { bg: colors.warningSoft, fg: colors.warning };
      case 'info':
        return { bg: colors.primarySoft, fg: colors.primary };
      case 'neutral':
      default:
        return { bg: colors.surfaceMuted, fg: colors.textSecondary };
    }
  })();

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text style={[TYPOGRAPHY.captionMedium, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.sm + 4,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.pill,
  },
  icon: {
    marginRight: 6,
  },
});
