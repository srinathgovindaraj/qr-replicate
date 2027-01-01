import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { useTheme } from '@/hooks/useTheme';
import { SPACING, TYPOGRAPHY } from '@/theme/tokens';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
}: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
        ]}
      >
        {icon}
      </View>
      <Text style={[TYPOGRAPHY.heading, { color: colors.textPrimary, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text
        style={[
          TYPOGRAPHY.body,
          {
            color: colors.textSecondary,
            textAlign: 'center',
            marginTop: SPACING.sm,
            maxWidth: 280,
          },
        ]}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <View style={styles.actionWrap}>
          <AppButton
            label={actionLabel}
            onPress={onAction}
            icon={actionIcon}
            compact
            fullWidth={false}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  actionWrap: {
    marginTop: SPACING.lg,
  },
});
