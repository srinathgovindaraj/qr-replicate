import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Info } from 'lucide-react-native';

import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

interface NoticeBannerProps {
  message: string;
  secondary?: string;
  tone?: 'neutral' | 'info' | 'warning';
}

export function NoticeBanner({ message, secondary, tone = 'neutral' }: NoticeBannerProps) {
  const { colors } = useTheme();

  const palette = (() => {
    switch (tone) {
      case 'info':
        return { bg: colors.primarySoft, fg: colors.primary, text: colors.textPrimary };
      case 'warning':
        return { bg: colors.warningSoft, fg: colors.warning, text: colors.textPrimary };
      case 'neutral':
      default:
        return { bg: colors.surfaceMuted, fg: colors.textSecondary, text: colors.textSecondary };
    }
  })();

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Info size={16} color={palette.fg} strokeWidth={2} style={styles.icon} />
      <View style={styles.textBlock}>
        <Text style={[TYPOGRAPHY.caption, { color: palette.text, lineHeight: 19 }]}>
          {message}
        </Text>
        {secondary ? (
          <Text
            style={[
              TYPOGRAPHY.captionMedium,
              { color: palette.text, marginTop: 4, lineHeight: 19 },
            ]}
          >
            {secondary}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.sm + 4,
    borderRadius: RADIUS.button,
  },
  icon: {
    marginTop: 2,
    marginRight: SPACING.sm + 2,
  },
  textBlock: {
    flex: 1,
  },
});
