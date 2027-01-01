import { CameraView, type BarcodeScanningResult, useCameraPermissions } from 'expo-camera';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Camera,
  CameraOff,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  RotateCcw,
  X,
} from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Linking,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { ScanOverlay } from '@/features/scanner/ScanOverlay';
import { useGalleryImport } from '@/hooks/useGalleryImport';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { triggerErrorHaptic, triggerScanSuccessHaptic } from '@/services/hapticsService';
import { setActiveScanSession } from '@/services/scanSession';
import { PALETTE, RADIUS, SPACING, TOUCH_TARGET, TYPOGRAPHY } from '@/theme/tokens';
import type { OriginalImageMeta } from '@/types/comparison';

export default function ScannerScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { settings } = useSettings();
  const { importing, importFromGallery } = useGalleryImport();
  const [permission, requestPermission] = useCameraPermissions();

  const [isFocused, setIsFocused] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraKey, setCameraKey] = useState(0);

  const cameraRef = useRef<CameraView | null>(null);
  const previewSizeRef = useRef<{ width: number; height: number } | undefined>(undefined);
  const sessionStartRef = useRef<number>(Date.now());
  // Prevents duplicate scan callbacks while capturing image / transitioning
  const scanLockRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      scanLockRef.current = false;
      sessionStartRef.current = Date.now();
      setIsProcessing(false);
      setScanError(null);
      setCameraError(null);
      setIsFocused(true);

      return () => {
        setIsFocused(false);
        setTorchOn(false);
        scanLockRef.current = true;
      };
    }, [])
  );

  const handleClose = () => {
    setTorchOn(false);
    router.back();
  };

  const handleRetry = () => {
    scanLockRef.current = false;
    sessionStartRef.current = Date.now();
    setScanError(null);
    setCameraError(null);
    setIsProcessing(false);
    setCameraKey((prev) => prev + 1);
  };

  const handleCameraLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      previewSizeRef.current = { width, height };
    }
  };

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scanLockRef.current) return;
      scanLockRef.current = true;

      if (!result || typeof result.data !== 'string' || result.data.length === 0) {
        void triggerErrorHaptic(settings.hapticsEnabled);
        setScanError('The QR code could not be read cleanly. Hold steady and try again.');
        return;
      }

      const cameraScanTimeMs = Math.max(1, Date.now() - sessionStartRef.current);
      setIsProcessing(true);
      void triggerScanSuccessHaptic(settings.hapticsEnabled);

      void (async () => {
        let originalImage: OriginalImageMeta | undefined;

        // Capture the original QR photo locally for Scenario 1 (Original Image Copy) comparison
        try {
          if (cameraRef.current) {
            const photo = await cameraRef.current.takePictureAsync({
              quality: 0.92,
              skipProcessing: false,
            });
            if (photo?.uri) {
              originalImage = {
                uri: photo.uri,
                width: photo.width || undefined,
                height: photo.height || undefined,
                bounds: result.bounds,
                cornerPoints: result.cornerPoints,
                previewSize: previewSizeRef.current,
                cameraScanTimeMs,
              };
            }
          }
        } catch {
          // Graceful fallback: Scenario 2 (Regenerated QR) still proceeds even if frame capture fails
        }

        setTorchOn(false);
        setActiveScanSession({
          payload: result.data,
          source: 'camera',
          scannedAt: Date.now(),
          originalImage,
        });
        router.replace('/preview');
      })();
    },
    [router, settings.hapticsEnabled]
  );

  if (!permission) {
    return (
      <View style={[styles.stateRoot, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    const canAskAgain = permission.canAskAgain;
    return (
      <SafeAreaView style={[styles.stateRoot, { backgroundColor: colors.background }]}>
        <View style={styles.stateCard}>
          <View style={[styles.stateIconWrap, { backgroundColor: colors.primarySoft }]}>
            {canAskAgain ? (
              <Camera size={30} color={colors.primary} strokeWidth={2} />
            ) : (
              <CameraOff size={30} color={colors.error} strokeWidth={2} />
            )}
          </View>
          <Text style={[TYPOGRAPHY.title, { color: colors.textPrimary, textAlign: 'center' }]}>
            {canAskAgain ? 'Camera access needed' : 'Camera permission denied'}
          </Text>
          <Text
            style={[
              TYPOGRAPHY.body,
              {
                color: colors.textSecondary,
                textAlign: 'center',
                marginTop: SPACING.sm,
              },
            ]}
          >
            {canAskAgain
              ? 'ReQR uses your camera offline to scan your paper metro ticket QR code.'
              : 'Enable camera access in your device settings to scan tickets, or import a ticket photo from your gallery.'}
          </Text>

          <View style={styles.stateActions}>
            {canAskAgain ? (
              <AppButton
                label="Allow Camera"
                onPress={() => void requestPermission()}
                icon={<Camera size={18} color={colors.onPrimary} strokeWidth={2.2} />}
              />
            ) : (
              <AppButton
                label="Open Settings"
                onPress={() => void Linking.openSettings()}
              />
            )}
            <AppButton
              label="Import from Gallery"
              variant="outline"
              loading={importing}
              onPress={() => void importFromGallery()}
              icon={<ImagePlus size={18} color={colors.textPrimary} strokeWidth={2} />}
            />
            <AppButton label="Cancel" variant="ghost" onPress={handleClose} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const activeError = cameraError ?? scanError;

  return (
    <View style={styles.cameraRoot} onLayout={handleCameraLayout}>
      <StatusBar barStyle="light-content" />

      {isFocused && !activeError ? (
        <CameraView
          ref={cameraRef}
          key={cameraKey}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchOn}
          autofocus="on"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={isProcessing ? undefined : handleBarcodeScanned}
          onMountError={(event) => {
            setCameraError(
              event?.message
                ? `Camera error: ${event.message}`
                : 'Unable to start the camera. Please retry.'
            );
          }}
        />
      ) : null}

      {!activeError ? (
        <ScanOverlay
          isProcessing={isProcessing}
          hint="Align your paper ticket QR code inside the frame"
        />
      ) : null}

      {activeError ? (
        <View style={styles.errorContainer}>
          <View style={styles.errorCard}>
            <Text style={[TYPOGRAPHY.heading, { color: PALETTE.pureWhite, textAlign: 'center' }]}>
              Scanning interrupted
            </Text>
            <Text
              style={[
                TYPOGRAPHY.body,
                {
                  color: 'rgba(255,255,255,0.8)',
                  textAlign: 'center',
                  marginTop: SPACING.sm,
                },
              ]}
            >
              {activeError}
            </Text>
            <View style={styles.errorActions}>
              <AppButton
                label="Retry Scan"
                onPress={handleRetry}
                icon={<RotateCcw size={18} color={PALETTE.pureWhite} strokeWidth={2.2} />}
              />
              <AppButton
                label="Import from Gallery"
                variant="secondary"
                loading={importing}
                onPress={() => void importFromGallery()}
              />
            </View>
          </View>
        </View>
      ) : null}

      <SafeAreaView edges={['top']} style={styles.topControls} pointerEvents="box-none">
        <Pressable
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Close scanner"
          style={({ pressed }) => [styles.circleBtn, { opacity: pressed ? 0.72 : 1 }]}
        >
          <X size={22} color={PALETTE.pureWhite} strokeWidth={2.2} />
        </Pressable>

        <Text style={[TYPOGRAPHY.heading, styles.topTitle]}>Scan Ticket QR</Text>

        <Pressable
          onPress={() => setTorchOn((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={torchOn ? 'Turn off flashlight' : 'Turn on flashlight'}
          accessibilityState={{ selected: torchOn }}
          style={({ pressed }) => [
            styles.circleBtn,
            torchOn ? styles.circleBtnActive : null,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          {torchOn ? (
            <FlashlightOff size={20} color={PALETTE.pureWhite} strokeWidth={2.2} />
          ) : (
            <Flashlight size={20} color={PALETTE.pureWhite} strokeWidth={2.2} />
          )}
        </Pressable>
      </SafeAreaView>

      {!activeError ? (
        <SafeAreaView
          edges={['bottom']}
          style={styles.bottomControls}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={() => void importFromGallery()}
            disabled={importing || isProcessing}
            accessibilityRole="button"
            accessibilityLabel="Import QR code from gallery"
            style={({ pressed }) => [
              styles.galleryPill,
              { opacity: pressed || importing ? 0.75 : 1 },
            ]}
          >
            {importing ? (
              <ActivityIndicator size="small" color={PALETTE.pureWhite} />
            ) : (
              <>
                <ImagePlus size={18} color={PALETTE.pureWhite} strokeWidth={2} />
                <Text style={[TYPOGRAPHY.captionMedium, styles.galleryPillText]}>
                  Import from Gallery
                </Text>
              </>
            )}
          </Pressable>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cameraRoot: {
    flex: 1,
    backgroundColor: PALETTE.pureBlack,
  },
  stateRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  stateCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  stateIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md + 4,
  },
  stateActions: {
    width: '100%',
    marginTop: SPACING.lg + 4,
    gap: SPACING.sm + 4,
  },
  topControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  topTitle: {
    color: PALETTE.pureWhite,
  },
  circleBtn: {
    width: TOUCH_TARGET.min,
    height: TOUCH_TARGET.min,
    borderRadius: TOUCH_TARGET.min / 2,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: {
    backgroundColor: PALETTE.primary,
  },
  bottomControls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: SPACING.lg,
  },
  galleryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET.min,
    paddingHorizontal: SPACING.md + 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  galleryPillText: {
    color: PALETTE.pureWhite,
  },
  errorContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  errorCard: {
    width: '100%',
  },
  errorActions: {
    marginTop: SPACING.lg,
    gap: SPACING.sm + 4,
  },
});
