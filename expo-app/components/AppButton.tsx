import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  compact = false,
  fullWidth = true,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const getContainerColors = (pressed: boolean) => {
    switch (variant) {
      case 'primary':
        return {
          bg: pressed ? colors.primaryPressed : colors.primary,
          border: 'transparent',
          text: colors.onPrimary,
        };
      case 'secondary':
        return {
          bg: pressed ? colors.surfaceMuted : colors.surface,
          border: 'transparent',
          text: colors.textPrimary,
        };
      case 'outline':
        return {
          bg: pressed ? colors.surfaceMuted : colors.surface,
          border: colors.border,
          text: colors.textPrimary,
        };
      case 'danger':
        return {
          bg: pressed ? colors.errorSoft : colors.error,
          border: 'transparent',
          text: pressed ? colors.error : colors.onPrimary,
        };
      case 'ghost':
      default:
        return {
          bg: pressed ? colors.surface : 'transparent',
          border: 'transparent',
          text: colors.primary,
        };
    }
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => {
        const palette = getContainerColors(pressed && !isDisabled);
        return [
          styles.base,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            borderWidth: variant === 'outline' ? 1 : 0,
            minHeight: compact ? TOUCH_TARGET.compactHeight : TOUCH_TARGET.buttonHeight,
            opacity: isDisabled ? 0.55 : 1,
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
          },
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const palette = getContainerColors(pressed && !isDisabled);
        return (
          <View style={styles.inner}>
            {loading ? (
              <ActivityIndicator size="small" color={palette.text} />
            ) : (
              <>
                {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
                <Text
                  numberOfLines={1}
                  style={[
                    TYPOGRAPHY.button,
                    { color: palette.text, fontSize: compact ? 14 : 15 },
                  ]}
                >
                  {label}
                </Text>
              </>
            )}
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.button,
    paddingHorizontal: SPACING.md + 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: SPACING.sm,
  },
});
