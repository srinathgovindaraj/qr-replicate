import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking } from 'react-native';

import { useSettings } from '@/hooks/useSettings';
import { pickAndScanGalleryImage } from '@/services/galleryScanService';
import { triggerErrorHaptic, triggerScanSuccessHaptic } from '@/services/hapticsService';
import { setActiveScanSession } from '@/services/scanSession';

export function useGalleryImport() {
  const router = useRouter();
  const { settings } = useSettings();
  const [importing, setImporting] = useState(false);

  const importFromGallery = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    try {
      const result = await pickAndScanGalleryImage();

      if (result.status === 'cancelled') {
        return;
      }

      if (result.status === 'permission_denied') {
        await triggerErrorHaptic(settings.hapticsEnabled);
        Alert.alert('Photo Access Needed', result.message, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ]);
        return;
      }

      if (result.status === 'no_qr_found' || result.status === 'error') {
        await triggerErrorHaptic(settings.hapticsEnabled);
        Alert.alert(
          result.status === 'no_qr_found' ? 'No QR Found' : 'Import Failed',
          result.message,
          [{ text: 'OK' }]
        );
        return;
      }

      await triggerScanSuccessHaptic(settings.hapticsEnabled);
      setActiveScanSession({
        payload: result.payload,
        source: 'gallery',
        scannedAt: result.scannedAt,
        originalImage: result.originalImage,
      });
      router.push('/preview');
    } finally {
      setImporting(false);
    }
  }, [importing, router, settings.hapticsEnabled]);

  return { importing, importFromGallery };
}
