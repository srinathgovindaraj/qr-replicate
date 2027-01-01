import jsQR from 'jsqr';
import QRCode from 'qrcode';

import { APP_INFO } from '@/constants/app';
import { bytesEqual, computeImageClarity } from '@/services/imageClarityService';
import { hashPayload } from '@/services/payloadHash';
import type { PayloadFormat, QRReplicationOutcome } from '@/types/qr';
import {
  hasUnpairedSurrogate,
  hasUnsupportedControlChars,
  stringToUtf8Bytes,
} from '@/utils/validation';

/**
 * Infers a purely informational payload format label for display.
 * Never alters the payload bytes.
 */
export function detectPayloadFormat(payload: string): PayloadFormat {
  const trimmed = payload.trim();
  if (/^\d+$/.test(payload)) {
    return 'numeric';
  }
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return 'url';
  }
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // Fall through to text/utf8
    }
  }
  for (let i = 0; i < payload.length; i++) {
    if (payload.charCodeAt(i) > 0x7f) {
      return 'utf8';
    }
  }
  return 'text';
}

export function getPayloadFormatLabel(format: PayloadFormat): string {
  switch (format) {
    case 'numeric':
      return 'Numeric';
    case 'url':
      return 'URL';
    case 'json':
      return 'JSON';
    case 'utf8':
      return 'UTF-8 Text';
    case 'text':
    default:
      return 'Plain Text';
  }
}

/**
 * Renders a QR module matrix with a proper quiet zone into a flat RGBA buffer
 * so jsQR can perform a real offline round-trip decode check.
 */
export function renderMatrixToRgba(
  data: Uint8Array,
  moduleCount: number,
  quietZone: number,
  scale: number
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const totalModules = moduleCount + quietZone * 2;
  const size = totalModules * scale;
  const rgba = new Uint8ClampedArray(size * size * 4);
  // Fill pure white opaque background
  rgba.fill(255);

  for (let row = 0; row < moduleCount; row++) {
    const destYBase = (row + quietZone) * scale;
    for (let col = 0; col < moduleCount; col++) {
      const isDark = data[row * moduleCount + col] === 1;
      if (!isDark) continue;

      const destXBase = (col + quietZone) * scale;
      for (let dy = 0; dy < scale; dy++) {
        const yOffset = (destYBase + dy) * size;
        for (let dx = 0; dx < scale; dx++) {
          const idx = (yOffset + destXBase + dx) * 4;
          rgba[idx] = 0;
          rgba[idx + 1] = 0;
          rgba[idx + 2] = 0;
          rgba[idx + 3] = 255;
        }
      }
    }
  }

  return { rgba, width: size, height: size };
}

/**
 * Core QR Integrity & Verification Proof-of-Concept Service.
 *
 * Guarantees:
 * 1. Never trims, modifies, or normalizes the scanned payload.
 * 2. Rejects empty, unsupported binary/control-character, unpaired-surrogate, or oversized payloads.
 * 3. Encodes the exact payload into a QR matrix offline via `qrcode`.
 * 4. Renders the matrix with a 4-module quiet zone and decodes it back via `jsQR`.
 * 5. Confirms decoded output matches the original payload verbatim (character-for-character and length).
 */
export function replicateAndVerifyPayload(rawPayload: string): QRReplicationOutcome {
  if (typeof rawPayload !== 'string' || rawPayload.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_PAYLOAD',
        title: 'Empty QR code',
        message: 'This QR code contains no data to replicate. Please try scanning again.',
      },
    };
  }

  if (hasUnpairedSurrogate(rawPayload)) {
    return {
      ok: false,
      error: {
        code: 'BINARY_UNSUPPORTED',
        title: 'Unsupported binary format',
        message:
          'This QR code contains raw binary data that cannot be safely preserved verbatim. To avoid producing an incorrect ticket, replication was stopped.',
      },
    };
  }

  if (hasUnsupportedControlChars(rawPayload)) {
    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_CONTROL_CHARS',
        title: 'Unsupported payload format',
        message:
          'This QR code contains non-printable binary or control bytes that cannot be reproduced accurately as text. Please use your original physical ticket.',
      },
    };
  }

  const utf8Bytes = stringToUtf8Bytes(rawPayload);
  if (utf8Bytes.length > APP_INFO.maxPayloadBytes) {
    return {
      ok: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        title: 'QR data too large',
        message: `This QR payload (${utf8Bytes.length} bytes) exceeds the ${APP_INFO.maxPayloadBytes}-byte QR Version 40-M capacity.`,
      },
    };
  }

  let qr;
  try {
    qr = QRCode.create(rawPayload, {
      errorCorrectionLevel: APP_INFO.defaultErrorCorrection,
    });
  } catch (err) {
    return {
      ok: false,
      error: {
        code: 'ENCODE_FAILED',
        title: 'Unable to regenerate QR',
        message:
          err instanceof Error
            ? `Encoding failed: ${err.message}`
            : 'This payload could not be encoded into a standard QR code.',
      },
    };
  }

  const moduleCount = qr.modules.size;
  const qrVersion = qr.version;

  // Keep memory usage bounded even for dense Version 40 (177x177) codes
  const scale = moduleCount > 90 ? 2 : moduleCount > 55 ? 3 : 4;
  const { rgba, width, height } = renderMatrixToRgba(
    qr.modules.data,
    moduleCount,
    APP_INFO.quietZoneModules,
    scale
  );

  const decodeStart =
    typeof globalThis.performance !== 'undefined' && typeof globalThis.performance.now === 'function'
      ? globalThis.performance.now()
      : Date.now();

  const decoded = jsQR(rgba, width, height, {
    inversionAttempts: 'dontInvert',
  });

  const decodeEnd =
    typeof globalThis.performance !== 'undefined' && typeof globalThis.performance.now === 'function'
      ? globalThis.performance.now()
      : Date.now();
  const scanTimeMs = Math.max(0.1, Math.round((decodeEnd - decodeStart) * 10) / 10);

  if (!decoded) {
    return {
      ok: false,
      error: {
        code: 'ROUND_TRIP_DECODE_FAILED',
        title: 'Verification failed',
        message:
          'The regenerated QR code could not be decoded during verification. Please scan again with better lighting.',
      },
    };
  }

  const byteMatch = bytesEqual(decoded.binaryData, utf8Bytes);
  if (decoded.data !== rawPayload || !byteMatch) {
    return {
      ok: false,
      error: {
        code: 'ROUND_TRIP_MISMATCH',
        title: 'Payload mismatch detected',
        message:
          'The reproduced QR data did not match the original scanned bytes verbatim. Replication was aborted for safety — please use your original ticket.',
      },
    };
  }

  const clarity = computeImageClarity(rgba, width, height);

  return {
    ok: true,
    payload: rawPayload,
    payloadHash: hashPayload(rawPayload),
    payloadLength: rawPayload.length,
    byteLength: utf8Bytes.length,
    moduleCount,
    qrVersion,
    errorCorrection: APP_INFO.defaultErrorCorrection,
    verified: true,
    byteMatch: true,
    scanTimeMs,
    clarity,
    decodedPayload: decoded.data,
    payloadFormat: detectPayloadFormat(rawPayload),
  };
}
