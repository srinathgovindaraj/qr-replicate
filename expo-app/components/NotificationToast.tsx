import { Bell, CircleCheck, CircleExclamationPoint, Info, X } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/useTheme';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type { AppNotification } from '@/types/notification';

interface NotificationToastProps {
  notification: AppNotification | null;
  onDismiss: () => void;
}

/**
 * Floating frosted pill toast notification that slides cleanly below the top safe area.
 * Follows the active Light/Dark theme with emerald/amber/red status dot accents.
 */
export function NotificationToast({ notification, onDismiss }: NotificationToastProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-96)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (notification) {
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          damping: 18,
          stiffness: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -96,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [notification, opacity, translateY]);

  if (!notification) return null;

  const tonePalette = (() => {
    switch (notification.tone) {
      case 'success':
        return { bg: colors.successSoft, fg: colors.success };
      case 'warning':
        return { bg: colors.warningSoft, fg: colors.warning };
      case 'error':
        return { bg: colors.errorSoft, fg: colors.error };
      case 'info':
      default:
        return { bg: colors.primarySoft, fg: colors.primary };
    }
  })();

  const Icon =
    notification.tone === 'success'
      ? CircleCheck
      : notification.tone === 'warning' || notification.tone === 'error'
        ? CircleExclamationPoint
        : notification.category === 'system'
          ? Bell
          : Info;

  const shadowStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: colors.isDark
            ? '0 12px 32px rgba(0, 0, 0, 0.45)'
            : '0 10px 28px rgba(17, 24, 39, 0.12)',
        } as unknown as object)
      : {
          shadowColor: '#000000',
          shadowOpacity: colors.isDark ? 0.4 : 0.12,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 12,
        };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { top: Math.max(insets.top + 8, Platform.OS === 'ios' ? 14 : 12) },
      ]}
    >
      <Animated.View
        style={[
          styles.toast,
          {
            backgroundColor: colors.tabBarBg,
            borderColor: colors.tabBarBorder,
            transform: [{ translateY }],
            opacity,
          },
          shadowStyle,
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: tonePalette.bg }]}>
          <Icon size={17} color={tonePalette.fg} strokeWidth={2.2} />
        </View>
        <View style={styles.textWrap}>
          <Text
            style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, fontSize: 14 }]}
            numberOfLines={1}
          >
            {notification.title}
          </Text>
          {notification.message ? (
            <Text
              style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 1 }]}
              numberOfLines={2}
            >
              {notification.message}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          hitSlop={8}
          style={styles.closeBtn}
        >
          <X size={16} color={colors.textSecondary} strokeWidth={2.2} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    alignItems: 'center',
    zIndex: 999,
  },
  toast: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm + 4,
    paddingVertical: SPACING.sm + 3,
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
