import { type Action, manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import jsQR from 'jsqr';

import {
  base64ToBytes,
  bytesEqual,
  computeImageClarity,
  computeRotationFromCorners,
  computeSquareCropRect,
  decodePngToRgba,
} from '@/services/imageClarityService';
import type { OriginalImageCopyResult, OriginalImageMeta } from '@/types/comparison';
import { stringToUtf8Bytes } from '@/utils/validation';

const ANALYSIS_MAX_DIM = 900;

/**
 * Scenario 1: Original Image Copy.
 *
 * - Keeps the captured QR pixels untouched (lossless PNG output, no redrawing/re-encoding of QR modules).
 * - Crops tightly around the QR code with a safe quiet-zone margin when bounds are available.
 * - Straightens minor tilt from cornerPoints (plus optional manual rotation nudge).
 * - Measures real image clarity (sharpness, contrast, brightness) and verifies decode + scan time via jsQR.
 */
export async function prepareOriginalImageCopy(params: {
  meta: OriginalImageMeta;
  expectedPayload: string;
  extraRotationDeg?: number;
  disableAutoStraighten?: boolean;
}): Promise<OriginalImageCopyResult> {
  const {
    meta,
    expectedPayload,
    extraRotationDeg = 0,
    disableAutoStraighten = false,
  } = params;

  const autoRotationDeg = disableAutoStraighten
    ? 0
    : computeRotationFromCorners(meta.cornerPoints);
  const totalRotationDeg = Math.round((autoRotationDeg + extraRotationDeg) * 10) / 10;

  if (!meta.uri) {
    return {
      status: 'unavailable',
      rotationDeg: totalRotationDeg,
      autoRotationDeg,
      cropped: false,
      straightened: false,
      scanSuccess: false,
      scanTimeMs: 0,
      payloadMatch: false,
      byteMatch: false,
      error: 'No original image was captured for this scan.',
    };
  }

  const startedAt = Date.now();
  try {
    const actions: Action[] = [];
    let cropped = false;

    // 1. Crop first (while bounds/cornerPoints align with original unrotated frame)
    if (meta.width && meta.height) {
      const rect = computeSquareCropRect({
        imageWidth: meta.width,
        imageHeight: meta.height,
        bounds: meta.bounds,
        cornerPoints: meta.cornerPoints,
        previewSize: meta.previewSize,
        paddingRatio: 0.24,
      });
      if (rect) {
        actions.push({ crop: rect });
        cropped = true;
      }
    }

    // 2. Straighten / rotate without altering the QR module pattern
    if (Math.abs(totalRotationDeg) >= 0.5) {
      actions.push({ rotate: totalRotationDeg });
    }

    // Produce lossless PNG so QR module edges remain unaltered
    const saved = await manipulateAsync(meta.uri, actions, {
      format: SaveFormat.PNG,
      base64: false,
    });

    // Build a bounded lossless analysis copy for pixel clarity + jsQR verification
    const maxSide = Math.max(saved.width, saved.height);
    const analysisActions: Action[] =
      maxSide > ANALYSIS_MAX_DIM
        ? [{ resize: { width: saved.width >= saved.height ? ANALYSIS_MAX_DIM : undefined, height: saved.height > saved.width ? ANALYSIS_MAX_DIM : undefined } }]
        : [];

    const analysisResult = await manipulateAsync(saved.uri, analysisActions, {
      format: SaveFormat.PNG,
      base64: true,
    });

    if (!analysisResult.base64) {
      return {
        status: 'ready',
        imageUri: saved.uri,
        width: saved.width,
        height: saved.height,
        rotationDeg: totalRotationDeg,
        autoRotationDeg,
        cropped,
        straightened: Math.abs(totalRotationDeg) >= 0.5,
        scanSuccess: false,
        scanTimeMs: Date.now() - startedAt,
        payloadMatch: false,
        byteMatch: false,
        error: 'Image saved locally, but pixel data was unavailable for clarity scoring.',
      };
    }

    const pngBytes = base64ToBytes(analysisResult.base64);
    const { rgba, width, height } = decodePngToRgba(pngBytes);
    const clarity = computeImageClarity(rgba, width, height);

    const decodeStart = Date.now();
    const decoded = jsQR(rgba, width, height, { inversionAttempts: 'attemptBoth' });
    const decodeMs = Math.max(1, Date.now() - decodeStart);

    const expectedBytes = stringToUtf8Bytes(expectedPayload);
    const payloadMatch = Boolean(decoded && decoded.data === expectedPayload);
    const byteMatch = Boolean(decoded && bytesEqual(decoded.binaryData, expectedBytes));

    // If auto-crop clipped too tightly to decode on a skewed camera frame, fall back cleanly to uncropped image
    if (!decoded && cropped) {
      const fallbackActions: Action[] =
        Math.abs(totalRotationDeg) >= 0.5 ? [{ rotate: totalRotationDeg }] : [];
      const fallback = await manipulateAsync(meta.uri, fallbackActions, {
        format: SaveFormat.PNG,
        base64: false,
      });
      const fallbackMax = Math.max(fallback.width, fallback.height);
      const fbResize: Action[] =
        fallbackMax > ANALYSIS_MAX_DIM
          ? [{ resize: { width: fallback.width >= fallback.height ? ANALYSIS_MAX_DIM : undefined, height: fallback.height > fallback.width ? ANALYSIS_MAX_DIM : undefined } }]
          : [];
      const fbAnalysis = await manipulateAsync(fallback.uri, fbResize, {
        format: SaveFormat.PNG,
        base64: true,
      });

      if (fbAnalysis.base64) {
        const fbDecodedImg = decodePngToRgba(base64ToBytes(fbAnalysis.base64));
        const fbClarity = computeImageClarity(fbDecodedImg.rgba, fbDecodedImg.width, fbDecodedImg.height);
        const fbStart = Date.now();
        const fbQr = jsQR(fbDecodedImg.rgba, fbDecodedImg.width, fbDecodedImg.height, {
          inversionAttempts: 'attemptBoth',
        });
        const fbDecodeMs = Math.max(1, Date.now() - fbStart);
        if (fbQr) {
          return {
            status: 'ready',
            imageUri: fallback.uri,
            width: fallback.width,
            height: fallback.height,
            rotationDeg: totalRotationDeg,
            autoRotationDeg,
            cropped: false,
            straightened: Math.abs(totalRotationDeg) >= 0.5,
            scanSuccess: true,
            scanTimeMs: fbDecodeMs,
            decodedPayload: fbQr.data,
            payloadMatch: fbQr.data === expectedPayload,
            byteMatch: bytesEqual(fbQr.binaryData, expectedBytes),
            clarity: fbClarity,
          };
        }
      }
    }

    return {
      status: 'ready',
      imageUri: saved.uri,
      width: saved.width,
      height: saved.height,
      rotationDeg: totalRotationDeg,
      autoRotationDeg,
      cropped,
      straightened: Math.abs(totalRotationDeg) >= 0.5,
      scanSuccess: Boolean(decoded),
      scanTimeMs: decodeMs,
      decodedPayload: decoded?.data,
      payloadMatch,
      byteMatch,
      clarity,
      error: decoded
        ? undefined
        : 'Original image saved, but jsQR could not re-decode the cropped photo. Try straightening or rotating it.',
    };
  } catch (err) {
    return {
      status: 'error',
      rotationDeg: totalRotationDeg,
      autoRotationDeg,
      cropped: false,
      straightened: false,
      scanSuccess: false,
      scanTimeMs: Date.now() - startedAt,
      payloadMatch: false,
      byteMatch: false,
      error:
        err instanceof Error
          ? `Could not process original image: ${err.message}`
          : 'Could not process original image copy.',
    };
  }
}
