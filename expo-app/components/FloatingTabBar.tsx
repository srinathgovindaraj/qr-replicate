import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useRouter } from 'expo-router';
import { House, ScanLine, Settings, Ticket } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/useTheme';
import { FONT_FAMILY, RADIUS, SPACING, TOUCH_TARGET } from '@/theme/tokens';

/**
 * Floating translucent pill bottom tab bar with a detached circular Scan QR action button.
 * Keeps the 3 core navigation tabs (Home, My Tickets, Settings) while providing
 * one-tap thumb reachability to the QR scanner from every tab.
 */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 14);

  const renderIcon = (routeName: string, active: boolean) => {
    const iconColor = active ? colors.textPrimary : colors.textSecondary;
    const strokeWidth = active ? 2.25 : 1.9;
    switch (routeName) {
      case 'index':
        return <House size={20} color={iconColor} strokeWidth={strokeWidth} />;
      case 'tickets':
        return <Ticket size={20} color={iconColor} strokeWidth={strokeWidth} />;
      case 'settings':
      default:
        return <Settings size={20} color={iconColor} strokeWidth={strokeWidth} />;
    }
  };

  const getTabLabel = (routeName: string, fallback: string) => {
    switch (routeName) {
      case 'index':
        return 'Home';
      case 'tickets':
        return 'Tickets';
      case 'settings':
        return 'Settings';
      default:
        return fallback;
    }
  };

  const glassStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: colors.isDark
            ? '0 10px 30px rgba(0, 0, 0, 0.45)'
            : '0 8px 28px rgba(17, 24, 39, 0.08)',
        } as unknown as object)
      : {
          shadowColor: '#000000',
          shadowOpacity: colors.isDark ? 0.4 : 0.08,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
        },
      ]}
    >
      {/* Floating frosted tab capsule */}
      <View
        style={[
          styles.pill,
          {
            backgroundColor: colors.tabBarBg,
            borderColor: colors.tabBarBorder,
          },
          glassStyle,
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const label = getTabLabel(
            route.name,
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name
          );

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.title ?? label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tabItem,
                isFocused
                  ? {
                      backgroundColor: colors.tabActivePill,
                    }
                  : null,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              {renderIcon(route.name, isFocused)}
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: isFocused ? colors.textPrimary : colors.textSecondary,
                    fontFamily: isFocused ? FONT_FAMILY.semiBold : FONT_FAMILY.medium,
                  },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Detached circular floating Scan QR button */}
      <Pressable
        onPress={() => router.push('/scanner')}
        accessibilityRole="button"
        accessibilityLabel="Scan QR code"
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: pressed ? colors.surfaceMuted : colors.tabBarBg,
            borderColor: colors.tabBarBorder,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
          glassStyle,
        ]}
      >
        <ScanLine size={23} color={colors.textPrimary} strokeWidth={2.1} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pill: {
    flex: 1,
    maxWidth: 320,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    minHeight: 62,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    paddingVertical: 7,
    minHeight: TOUCH_TARGET.min + 6,
    gap: 2,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 13,
  },
  fab: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
