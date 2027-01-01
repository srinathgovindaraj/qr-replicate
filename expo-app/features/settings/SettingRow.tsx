import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

interface SettingRowProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  onPress?: () => void;
  toggleValue?: boolean;
  onToggle?: (next: boolean) => void;
  trailingText?: string;
  trailingBadge?: string;
  destructive?: boolean;
  disabled?: boolean;
  isLast?: boolean;
}

export function SettingRow({
  icon,
  title,
  description,
  onPress,
  toggleValue,
  onToggle,
  trailingText,
  trailingBadge,
  destructive = false,
  disabled = false,
  isLast = false,
}: SettingRowProps) {
  const { colors } = useTheme();
  const isSwitch = typeof toggleValue === 'boolean' && Boolean(onToggle);

  const content = (
    <View
      style={[
        styles.row,
        {
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: destructive ? colors.errorSoft : colors.surfaceElevated },
        ]}
      >
        {icon}
      </View>
      <View style={styles.textBlock}>
        <Text
          style={[
            TYPOGRAPHY.bodyMedium,
            { color: destructive ? colors.error : colors.textPrimary },
          ]}
        >
          {title}
        </Text>
        {description ? (
          <Text
            style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}
          >
            {description}
          </Text>
        ) : null}
      </View>

      {isSwitch ? (
        <Switch
          value={toggleValue}
          onValueChange={onToggle}
          disabled={disabled}
          trackColor={{ false: colors.surfaceMuted, true: colors.success }}
          thumbColor="#FFFFFF"
          accessibilityLabel={title}
        />
      ) : trailingBadge ? (
        <View style={[styles.badge, { backgroundColor: colors.successSoft }]}>
          <Text style={[TYPOGRAPHY.captionMedium, { color: colors.success, fontSize: 12 }]}>
            {trailingBadge}
          </Text>
        </View>
      ) : trailingText ? (
        <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
          {trailingText}
        </Text>
      ) : onPress ? (
        <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} />
      ) : null}
    </View>
  );

  if (onPress && !isSwitch && !disabled) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed }) => ({
          backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
        })}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm + 5,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET.min + 14,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm + 4,
  },
  textBlock: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
});
