import React from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { APP_INFO } from '@/constants/app';
import { PALETTE, RADIUS } from '@/theme/tokens';

interface QRCodeDisplayProps {
  value: string;
  size: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  quietZoneModules?: number;
  showFrame?: boolean;
}

/**
 * Renders a crisp high-contrast black-on-white QR code with a guaranteed quiet zone.
 * Always stays pure #000000 on #FFFFFF regardless of app dark/light theme for optimal gate scanning.
 */
export function QRCodeDisplay({
  value,
  size,
  errorCorrectionLevel = APP_INFO.defaultErrorCorrection,
  quietZoneModules = APP_INFO.quietZoneModules,
  showFrame = false,
}: QRCodeDisplayProps) {
  // Estimate a generous quiet-zone padding in pixels so optical scanners reliably detect finder patterns.
  const quietZonePx = Math.max(16, Math.round((size / 29) * quietZoneModules));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Digital QR code"
      style={[
        styles.wrapper,
        {
          padding: quietZonePx,
          backgroundColor: PALETTE.pureWhite,
          borderRadius: showFrame ? RADIUS.card : 0,
          borderWidth: showFrame ? 1 : 0,
          borderColor: showFrame ? PALETTE.lightBorder : 'transparent',
        },
      ]}
    >
      <QRCode
        value={value}
        size={size}
        ecl={errorCorrectionLevel}
        color={PALETTE.pureBlack}
        backgroundColor={PALETTE.pureWhite}
        quietZone={0}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
