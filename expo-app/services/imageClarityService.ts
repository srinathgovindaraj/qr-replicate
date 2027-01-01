import { decode as decodePng } from 'fast-png';

import type { BoundsRect, ClarityRating, ImageClarityMetrics, Point2D } from '@/types/comparison';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_CHARS.length; i++) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}

/**
 * Pure-JS base64 decoder safe for both React Native Hermes and Node.js.
 */
export function base64ToBytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/[\r\n\s]/g, '');
  const len = cleaned.length;
  if (len === 0) return new Uint8Array(0);

  let padding = 0;
  if (cleaned[len - 1] === '=') padding++;
  if (cleaned[len - 2] === '=') padding++;

  const outLen = Math.floor((len * 3) / 4) - padding;
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const c0 = cleaned.charCodeAt(i);
    const c1 = cleaned.charCodeAt(i + 1);
    const c2 = cleaned.charCodeAt(i + 2);
    const c3 = cleaned.charCodeAt(i + 3);

    const a = c0 < 128 ? BASE64_LOOKUP[c0] : -1;
    const b = c1 < 128 ? BASE64_LOOKUP[c1] : -1;
    const c = c2 === 61 ? 0 : c2 < 128 ? BASE64_LOOKUP[c2] : -1;
    const d = c3 === 61 ? 0 : c3 < 128 ? BASE64_LOOKUP[c3] : -1;

    if (a < 0 || b < 0 || c < 0 || d < 0) {
      throw new Error('Invalid base64 image data.');
    }

    const triplet = (a << 18) | (b << 12) | (c << 6) | d;
    if (outIdx < outLen) out[outIdx++] = (triplet >> 16) & 0xff;
    if (outIdx < outLen) out[outIdx++] = (triplet >> 8) & 0xff;
    if (outIdx < outLen) out[outIdx++] = triplet & 0xff;
  }

  return out;
}

/**
 * Compares two byte arrays for exact byte-for-byte equality.
 */
export function bytesEqual(a: Uint8Array | readonly number[], b: Uint8Array | readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Decodes lossless PNG bytes into a normalized 4-channel RGBA buffer.
 */
export function decodePngToRgba(pngBytes: Uint8Array): {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
} {
  const decoded = decodePng(pngBytes);
  const { width, height, channels, data } = decoded;
  const pixelCount = width * height;
  const rgba = new Uint8ClampedArray(pixelCount * 4);
  const scale = decoded.depth === 16 ? 1 / 257 : 1;

  if (channels === 4) {
    if (decoded.depth === 8) {
      rgba.set(data as Uint8Array);
    } else {
      for (let i = 0; i < pixelCount * 4; i++) {
        rgba[i] = Math.round(data[i] * scale);
      }
    }
  } else if (channels === 3) {
    for (let i = 0; i < pixelCount; i++) {
      const src = i * 3;
      const dst = i * 4;
      rgba[dst] = Math.round(data[src] * scale);
      rgba[dst + 1] = Math.round(data[src + 1] * scale);
      rgba[dst + 2] = Math.round(data[src + 2] * scale);
      rgba[dst + 3] = 255;
    }
  } else if (channels === 2) {
    for (let i = 0; i < pixelCount; i++) {
      const gray = Math.round(data[i * 2] * scale);
      const alpha = Math.round(data[i * 2 + 1] * scale);
      const dst = i * 4;
      rgba[dst] = gray;
      rgba[dst + 1] = gray;
      rgba[dst + 2] = gray;
      rgba[dst + 3] = alpha;
    }
  } else {
    for (let i = 0; i < pixelCount; i++) {
      const gray = Math.round(data[i] * scale);
      const dst = i * 4;
      rgba[dst] = gray;
      rgba[dst + 1] = gray;
      rgba[dst + 2] = gray;
      rgba[dst + 3] = 255;
    }
  }

  return { rgba, width, height };
}

function getRating(score: number): ClarityRating {
  if (score >= 75) return 'Sharp';
  if (score >= 50) return 'Fair';
  if (score >= 25) return 'Soft';
  return 'Poor';
}

/**
 * Evaluates QR image clarity strictly on-device from an RGBA pixel buffer.
 * Uses Rec.709 luminance to measure:
 * - Sharpness (discrete Laplacian variance across interior pixels)
 * - RMS contrast (0-100)
 * - Mean brightness (0-255, flagging low-light < 85)
 */
export function computeImageClarity(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): ImageClarityMetrics {
  const step = Math.max(1, Math.floor(Math.max(width, height) / 280));
  const sw = Math.max(3, Math.floor(width / step));
  const sh = Math.max(3, Math.floor(height / step));
  const gray = new Float32Array(sw * sh);

  let sum = 0;
  let sumSq = 0;
  const count = sw * sh;

  for (let y = 0; y < sh; y++) {
    const srcY = Math.min(height - 1, y * step);
    for (let x = 0; x < sw; x++) {
      const srcX = Math.min(width - 1, x * step);
      const idx = (srcY * width + srcX) * 4;
      const lum = 0.2126 * rgba[idx] + 0.7152 * rgba[idx + 1] + 0.0722 * rgba[idx + 2];
      gray[y * sw + x] = lum;
      sum += lum;
      sumSq += lum * lum;
    }
  }

  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  const stdDev = Math.sqrt(variance);
  // Ideal high-contrast B&W QR has stdDev near ~115-127
  const contrast = Math.min(100, Math.round((stdDev / 115) * 100));

  // Discrete 4-neighbor Laplacian variance (measures edge sharpness)
  let lapSum = 0;
  let lapSumSq = 0;
  let lapCount = 0;
  for (let y = 1; y < sh - 1; y++) {
    const row = y * sw;
    for (let x = 1; x < sw - 1; x++) {
      const center = gray[row + x];
      const lap =
        gray[row - sw + x] +
        gray[row + sw + x] +
        gray[row + x - 1] +
        gray[row + x + 1] -
        4 * center;
      lapSum += lap;
      lapSumSq += lap * lap;
      lapCount++;
    }
  }

  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const lapVar = lapCount > 0 ? Math.max(0, lapSumSq / lapCount - lapMean * lapMean) : 0;
  const sharpness = Math.round(lapVar);

  // Combine sharpness (log-scaled), contrast, and exposure penalty into 0-100 clarity score
  const sharpnessScore = Math.min(100, (Math.log10(lapVar + 1) / 4.0) * 100);
  const brightnessScore =
    mean < 85
      ? Math.max(10, (mean / 85) * 80)
      : mean > 245
        ? Math.max(30, 100 - (mean - 245) * 7)
        : 100;

  const score = Math.max(
    0,
    Math.min(100, Math.round(sharpnessScore * 0.45 + contrast * 0.4 + brightnessScore * 0.15))
  );

  return {
    score,
    rating: getRating(score),
    sharpness,
    contrast,
    brightness: Math.round(mean),
    isLowLight: mean < 85,
    width,
    height,
  };
}

/**
 * Computes a mild straightening rotation angle (degrees, clamped to [-45, 45])
 * from detected QR corner points so tilted scans are deskewed without flipping.
 */
export function computeRotationFromCorners(corners?: Point2D[]): number {
  if (!corners || corners.length < 2) return 0;

  // Order candidate top edge using top-most / left-to-right heuristic
  let topLeft = corners[0];
  let topRight = corners[1];
  if (corners.length >= 4) {
    const sortedByY = [...corners].sort((a, b) => a.y - b.y);
    const topTwo = sortedByY.slice(0, 2).sort((a, b) => a.x - b.x);
    topLeft = topTwo[0];
    topRight = topTwo[1];
  } else if (topRight.x < topLeft.x) {
    const tmp = topLeft;
    topLeft = topRight;
    topRight = tmp;
  }

  const dx = topRight.x - topLeft.x;
  const dy = topRight.y - topLeft.y;
  if (Math.hypot(dx, dy) < 1) return 0;

  // Negative angle rotates the tilted edge back toward horizontal
  let angle = (-Math.atan2(dy, dx) * 180) / Math.PI;
  if (Math.abs(angle) > 45) {
    angle = ((angle + 45) % 90) - 45;
  }
  const rounded = Math.round(angle * 10) / 10;
  return Math.abs(rounded) < 1.2 ? 0 : rounded;
}

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/**
 * Computes a safe square crop rectangle around the QR code with generous quiet-zone padding.
 * Scales from camera preview coordinates to captured photo dimensions when both are available.
 */
export function computeSquareCropRect(params: {
  imageWidth: number;
  imageHeight: number;
  bounds?: BoundsRect;
  cornerPoints?: Point2D[];
  previewSize?: { width: number; height: number };
  paddingRatio?: number;
}): CropRect | null {
  const { imageWidth, imageHeight, bounds, cornerPoints, previewSize, paddingRatio = 0.24 } = params;
  if (imageWidth < 32 || imageHeight < 32) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  if (cornerPoints && cornerPoints.length >= 3) {
    for (const pt of cornerPoints) {
      if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
    }
  } else if (bounds && bounds.size.width > 8 && bounds.size.height > 8) {
    minX = bounds.origin.x;
    minY = bounds.origin.y;
    maxX = bounds.origin.x + bounds.size.width;
    maxY = bounds.origin.y + bounds.size.height;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || maxX - minX < 8 || maxY - minY < 8) {
    return null;
  }

  // Scale preview-space coordinates into photo-space coordinates when needed
  let scaleX = 1;
  let scaleY = 1;
  const looksLikePreviewSpace =
    previewSize &&
    previewSize.width > 0 &&
    previewSize.height > 0 &&
    maxX <= previewSize.width * 1.15 &&
    maxY <= previewSize.height * 1.15 &&
    (imageWidth > previewSize.width * 1.25 || imageHeight > previewSize.height * 1.25);

  if (looksLikePreviewSpace && previewSize) {
    scaleX = imageWidth / previewSize.width;
    scaleY = imageHeight / previewSize.height;
  }

  const sMinX = minX * scaleX;
  const sMinY = minY * scaleY;
  const sMaxX = maxX * scaleX;
  const sMaxY = maxY * scaleY;

  const boxW = sMaxX - sMinX;
  const boxH = sMaxY - sMinY;
  const side = Math.min(
    Math.min(imageWidth, imageHeight),
    Math.max(boxW, boxH) * (1 + paddingRatio * 2)
  );
  if (side < 32) return null;

  const cx = (sMinX + sMaxX) / 2;
  const cy = (sMinY + sMaxY) / 2;
  const originX = Math.max(0, Math.min(imageWidth - side, cx - side / 2));
  const originY = Math.max(0, Math.min(imageHeight - side, cy - side / 2));

  return {
    originX: Math.round(originX),
    originY: Math.round(originY),
    width: Math.max(1, Math.round(Math.min(side, imageWidth - originX))),
    height: Math.max(1, Math.round(Math.min(side, imageHeight - originY))),
  };
}
