import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QRCodeDisplay } from '@/components/QRCodeDisplay';
import { useFullscreenBrightness } from '@/hooks/useFullscreenBrightness';
import { useSettings } from '@/hooks/useSettings';
import { getFullscreenContent } from '@/services/scanSession';
import { PALETTE, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';

/**
 * High-contrast, distraction-free full-screen QR presentation screen.
 * Supports both:
 * - Scenario 1: Original Image Copy (cropped & straightened lossless photo at max brightness)
 * - Scenario 2: Regenerated QR (crisp vector black-on-white QR with proper quiet zone)
 */
export default function FullscreenQRScreen() {
  useKeepAwake();
  const router = useRouter();
  const { settings } = useSettings();
  const { width, height } = useWindowDimensions();

  const content = getFullscreenContent();
  // Original Image Copy always uses maximum brightness per comparison test requirement
  const forceMaxBrightness = content?.mode === 'original' ? true : settings.autoBrightness;
  useFullscreenBrightness(forceMaxBrightness);

  const maxQrSize = Math.min(width - 88, height - 220, 340);
  const qrSize = Math.max(200, Math.round(maxQrSize));
  const imageBoxSize = Math.max(240, Math.round(Math.min(width - 32, height - 120)));

  if (!content) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="dark" />
        <View style={styles.center}>
          <Text style={[TYPOGRAPHY.body, { color: PALETTE.lightTextSecondary }]}>
            No QR code selected.
          </Text>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.fallbackClose}
          >
            <Text style={[TYPOGRAPHY.button, { color: PALETTE.primary }]}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" hidden />

      <SafeAreaView edges={['top']} style={styles.topBar} pointerEvents="box-none">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Exit full-screen QR"
          hitSlop={10}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.65 : 1 }]}
        >
          <X size={22} color={PALETTE.lightTextPrimary} strokeWidth={2.2} />
        </Pressable>
      </SafeAreaView>

      <View style={styles.qrCenter}>
        {content.mode === 'original' ? (
          <Image
            source={{ uri: content.imageUri }}
            style={{ width: imageBoxSize, height: imageBoxSize }}
            resizeMode="contain"
            accessible
            accessibilityRole="image"
            accessibilityLabel="Original QR image copy"
          />
        ) : (
          <QRCodeDisplay value={content.payload} size={qrSize} quietZoneModules={4} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PALETTE.pureWhite,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  closeBtn: {
    width: TOUCH_TARGET.min,
    height: TOUCH_TARGET.min,
    borderRadius: TOUCH_TARGET.min / 2,
    backgroundColor: PALETTE.lightSurfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCenter: {
    flex: 1,
    backgroundColor: PALETTE.pureWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackClose: {
    marginTop: SPACING.md,
    minHeight: TOUCH_TARGET.min,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
});
