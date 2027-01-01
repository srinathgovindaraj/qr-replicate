import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PALETTE, SPACING, TYPOGRAPHY } from '@/theme/tokens';

interface ScanOverlayProps {
  hint?: string;
  isProcessing?: boolean;
}

/**
 * Clean camera viewfinder overlay with corner brackets and a subtle animated scan line.
 * Leaves the full QR detection area unobstructed for rapid scanning of wrinkled tickets.
 */
export function ScanOverlay({
  hint = 'Align your paper ticket QR code inside the frame',
  isProcessing = false,
}: ScanOverlayProps) {
  const { width } = useWindowDimensions();
  const frameSize = Math.min(268, Math.max(216, Math.round(width * 0.68)));
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 1850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 1850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [12, frameSize - 16],
  });

  return (
    <View style={styles.root} pointerEvents="none">
      <View style={styles.scrimTop} />
      <View style={styles.middleRow}>
        <View style={styles.scrimSide} />
        <View style={[styles.frame, { width: frameSize, height: frameSize }]}>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />

          {!isProcessing ? (
            <Animated.View
              style={[
                styles.scanLine,
                {
                  transform: [{ translateY }],
                },
              ]}
            />
          ) : null}
        </View>
        <View style={styles.scrimSide} />
      </View>
      <View style={styles.scrimBottom}>
        <Text style={[TYPOGRAPHY.captionMedium, styles.hintText]}>
          {isProcessing ? 'Verifying QR payload…' : hint}
        </Text>
      </View>
    </View>
  );
}

const CORNER_LEN = 32;
const CORNER_THICK = 4;
const SCRIM = 'rgba(15, 23, 42, 0.56)';

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
  },
  scrimTop: {
    flex: 1,
    backgroundColor: SCRIM,
  },
  middleRow: {
    flexDirection: 'row',
  },
  scrimSide: {
    flex: 1,
    backgroundColor: SCRIM,
  },
  frame: {
    position: 'relative',
    overflow: 'hidden',
  },
  scrimBottom: {
    flex: 1.2,
    backgroundColor: SCRIM,
    alignItems: 'center',
    paddingTop: SPACING.lg,
    paddingHorizontal: SPACING.xl,
  },
  hintText: {
    color: PALETTE.pureWhite,
    textAlign: 'center',
    opacity: 0.92,
  },
  corner: {
    position: 'absolute',
    width: CORNER_LEN,
    height: CORNER_LEN,
    borderColor: PALETTE.pureWhite,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICK,
    borderLeftWidth: CORNER_THICK,
    borderTopLeftRadius: 16,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICK,
    borderRightWidth: CORNER_THICK,
    borderTopRightRadius: 16,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICK,
    borderLeftWidth: CORNER_THICK,
    borderBottomLeftRadius: 16,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICK,
    borderRightWidth: CORNER_THICK,
    borderBottomRightRadius: 16,
  },
  scanLine: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: PALETTE.primary,
    shadowColor: PALETTE.primary,
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
});
