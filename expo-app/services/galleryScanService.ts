import { scanFromURLAsync } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';

import type { OriginalImageMeta } from '@/types/comparison';

export type GalleryScanResult =
  | { status: 'cancelled' }
  | { status: 'permission_denied'; message: string }
  | { status: 'no_qr_found'; message: string }
  | { status: 'error'; message: string }
  | {
      status: 'decoded';
      payload: string;
      scannedAt: number;
      originalImage: OriginalImageMeta;
    };

/**
 * Lets the user pick a single photo from their local gallery and decodes a QR code
 * completely offline using expo-camera's native scanner (iOS Vision / Android ML Kit).
 * Also returns the local image URI, dimensions, QR bounds, corner points, and scan time
 * so Scenario 1 (Original Image Copy) can crop and straighten it without altering the pattern.
 */
export async function pickAndScanGalleryImage(): Promise<GalleryScanResult> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return {
        status: 'permission_denied',
        message:
          'Photo library access is required to import a ticket screenshot or photo. You can enable it in Settings.',
      };
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
      exif: false,
    });

    if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) {
      return { status: 'cancelled' };
    }

    const asset = pickerResult.assets[0];
    if (!asset?.uri) {
      return {
        status: 'error',
        message: 'Could not read the selected image file. Please try another photo.',
      };
    }

    const scanStart = Date.now();
    const results = await scanFromURLAsync(asset.uri, ['qr']);
    const scanTimeMs = Math.max(1, Date.now() - scanStart);

    if (!results || results.length === 0) {
      return {
        status: 'no_qr_found',
        message:
          'No QR code was detected in that image. Try a clearer, well-lit photo with the full QR visible.',
      };
    }

    const first = results[0];
    if (typeof first.data !== 'string' || first.data.length === 0) {
      return {
        status: 'no_qr_found',
        message: 'The detected QR code was empty or unreadable. Please try another image.',
      };
    }

    return {
      status: 'decoded',
      payload: first.data,
      scannedAt: Date.now(),
      originalImage: {
        uri: asset.uri,
        width: asset.width || undefined,
        height: asset.height || undefined,
        bounds: first.bounds,
        cornerPoints: first.cornerPoints,
        cameraScanTimeMs: scanTimeMs,
      },
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? `Could not scan the selected image: ${err.message}`
          : 'An unexpected error occurred while reading the image.',
    };
  }
}
