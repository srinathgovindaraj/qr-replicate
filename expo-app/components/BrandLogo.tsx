import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';

interface BrandLogoProps {
  size?: number;
  /** Force dark ink surface regardless of theme (e.g., splash/about showcase). */
  monochromeDark?: boolean;
}

/**
 * Ultra-minimal geometric ReQR mark:
 * 3 clean corner finder arcs + 1 verified emerald dot inside a soft squircle.
 */
export function BrandLogo({ size = 40, monochromeDark = false }: BrandLogoProps) {
  const { isDark } = useTheme();
  const bg = monochromeDark ? '#111827' : isDark ? '#F8FAFC' : '#111827';
  const stroke = monochromeDark ? '#FFFFFF' : isDark ? '#0B0F17' : '#FFFFFF';
  const dot = monochromeDark ? '#10B981' : isDark ? '#0E9F6E' : '#10B981';

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="ReQR logo"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Rect x={2} y={2} width={96} height={96} rx={26} fill={bg} />
        {/* Top-left bracket */}
        <Path
          d="M27 42V32C27 29.24 29.24 27 32 27H42"
          fill="none"
          stroke={stroke}
          strokeWidth={7.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Top-right bracket */}
        <Path
          d="M58 27H68C70.76 27 73 29.24 73 32V42"
          fill="none"
          stroke={stroke}
          strokeWidth={7.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Bottom-left bracket */}
        <Path
          d="M27 58V68C27 70.76 29.24 73 32 73H42"
          fill="none"
          stroke={stroke}
          strokeWidth={7.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Verified digital dot */}
        <Circle cx={65} cy={65} r={8.5} fill={dot} />
      </Svg>
    </View>
  );
}
