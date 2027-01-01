import jsQR from 'jsqr';
import QRCode from 'qrcode';

import { APP_INFO } from '@/constants/app';
import { bytesEqual, computeImageClarity } from '@/services/imageClarityService';
import { renderMatrixToRgba, replicateAndVerifyPayload } from '@/services/qrService';
import type {
  BenchmarkCondition,
  BenchmarkSampleResult,
} from '@/types/comparison';
import { stringToUtf8Bytes } from '@/utils/validation';

/**
 * Sample payload resembling a typical metro transit QR ticket format (synthetic test string).
 * Never uploaded or transmitted anywhere.
 */
export const BENCHMARK_SAMPLE_PAYLOAD =
  'CMRL-SAMPLE|TKT:20261231-0945-A7F2|FROM:CENTRAL|TO:AIRPORT|FARE:50|EXP:20261231T2359Z';

function cloneRgba(src: Uint8ClampedArray): Uint8ClampedArray {
  return new Uint8ClampedArray(src);
}

/**
 * Simulates a folded/creased paper ticket: adds a diagonal crease shadow band and
 * subtle highlight ridge across the middle of the QR code, plus gentle paper tilt shading.
 */
function applyFoldEffect(src: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const out = cloneRgba(src);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      // Diagonal fold line passing near the center
      const dist = Math.abs(y - (0.48 * height + 0.14 * (x - width * 0.5)));
      let factor = 1.0 - 0.12 * (y / height);
      if (dist < 2.2) {
        // Sharp paper crease line (bright highlight + dark shadow edge)
        factor = dist < 1.0 ? 0.52 : 0.72;
      } else if (dist < 14) {
        // Soft crease shading gradient
        factor *= 0.76 + (dist / 14) * 0.24;
      }
      // Subtle lower-paper dimness from folding curve
      if (y > 0.48 * height + 0.14 * (x - width * 0.5)) {
        factor *= 0.86;
      }
      const r = Math.min(255, Math.max(0, Math.round(out[idx] * factor)));
      const g = Math.min(255, Math.max(0, Math.round(out[idx + 1] * factor)));
      const b = Math.min(255, Math.max(0, Math.round(out[idx + 2] * factor)));
      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
    }
  }
  return out;
}

/**
 * Simulates out-of-focus / camera shake blur via multi-pass 3x3 box filtering.
 */
function applyBlurEffect(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  passes = 3
): Uint8ClampedArray {
  let current = cloneRgba(src);
  for (let p = 0; p < passes; p++) {
    const next = new Uint8ClampedArray(current.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const nIdx = (ny * width + nx) * 4;
            rSum += current[nIdx];
            gSum += current[nIdx + 1];
            bSum += current[nIdx + 2];
            cnt++;
          }
        }
        const idx = (y * width + x) * 4;
        next[idx] = Math.round(rSum / cnt);
        next[idx + 1] = Math.round(gSum / cnt);
        next[idx + 2] = Math.round(bSum / cnt);
        next[idx + 3] = 255;
      }
    }
    current = next;
  }
  return current;
}

/**
 * Simulates dim metro-concourse / low-light capture with compressed luminance and deterministic noise.
 */
function applyLowLightEffect(
  src: Uint8ClampedArray,
  width: number,
  height: number
): Uint8ClampedArray {
  const out = cloneRgba(src);
  let seed = 42197;
  const nextNoise = () => {
    // Deterministic LCG in [-10, +10]
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return ((seed % 21) - 10);
  };

  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    const noise = nextNoise();
    // Compress dynamic range into dark dim window (~18..72 out of 255)
    for (let c = 0; c < 3; c++) {
      const dim = 18 + out[idx + c] * 0.21 + noise;
      out[idx + c] = Math.min(255, Math.max(0, Math.round(dim)));
    }
    out[idx + 3] = 255;
  }
  return out;
}

function nowMs(): number {
  if (typeof globalThis.performance !== 'undefined' && typeof globalThis.performance.now === 'function') {
    return globalThis.performance.now();
  }
  return Date.now();
}

function buildConditionImage(
  baseRgba: Uint8ClampedArray,
  width: number,
  height: number,
  condition: BenchmarkCondition
): Uint8ClampedArray {
  switch (condition) {
    case 'folded':
      return applyFoldEffect(baseRgba, width, height);
    case 'blurry':
      return applyBlurEffect(baseRgba, width, height, 3);
    case 'low_light':
      return applyLowLightEffect(baseRgba, width, height);
    case 'clean':
    default:
      return cloneRgba(baseRgba);
  }
}

const CONDITIONS: {
  condition: BenchmarkCondition;
  label: string;
  description: string;
}[] = [
  {
    condition: 'clean',
    label: 'Clean Print',
    description: 'High-contrast crisp QR baseline.',
  },
  {
    condition: 'folded',
    label: 'Folded / Creased',
    description: 'Diagonal paper crease shadow interrupting modules.',
  },
  {
    condition: 'blurry',
    label: 'Blurry Capture',
    description: '3-pass box blur simulating camera shake / soft focus.',
  },
  {
    condition: 'low_light',
    label: 'Low Light',
    description: 'Dim luminance (~18–72/255) with deterministic sensor noise.',
  },
];

/**
 * Runs a real, fully offline QR Comparison Test across Clean, Folded, Blurry,
 * and Low-Light sample images and measures actual scan success, exact byte/payload
 * match, scan time (ms), and image clarity for both Scenario 1 and Scenario 2.
 */
export function runSampleComparisonBenchmark(
  payload: string = BENCHMARK_SAMPLE_PAYLOAD
): BenchmarkSampleResult[] {
  const qr = QRCode.create(payload, { errorCorrectionLevel: APP_INFO.defaultErrorCorrection });
  const scale = qr.modules.size > 70 ? 3 : 4;
  const { rgba: baseRgba, width, height } = renderMatrixToRgba(
    qr.modules.data,
    qr.modules.size,
    APP_INFO.quietZoneModules,
    scale
  );
  const expectedBytes = stringToUtf8Bytes(payload);

  return CONDITIONS.map(({ condition, label, description }) => {
    const sampleRgba = buildConditionImage(baseRgba, width, height, condition);
    const originalClarity = computeImageClarity(sampleRgba, width, height);

    // Scenario 1: Original Image Copy (decode the captured image directly)
    const s1Start = nowMs();
    const s1Decoded = jsQR(sampleRgba, width, height, { inversionAttempts: 'attemptBoth' });
    const s1TimeMs = Math.max(0.1, Math.round((nowMs() - s1Start) * 10) / 10);
    const s1PayloadMatch = Boolean(s1Decoded && s1Decoded.data === payload);
    const s1ByteMatch = Boolean(s1Decoded && bytesEqual(s1Decoded.binaryData, expectedBytes));

    // Scenario 2: Regenerated QR (requires decoding original payload, then regenerating & re-verifying)
    const s2Start = nowMs();
    const regen = s1Decoded ? replicateAndVerifyPayload(s1Decoded.data) : null;
    const s2TotalTimeMs = regen
      ? Math.max(0.1, Math.round((nowMs() - s2Start) * 10) / 10)
      : 0;

    return {
      condition,
      label,
      description,
      originalCopy: {
        scanSuccess: Boolean(s1Decoded),
        scanTimeMs: s1TimeMs,
        payloadMatch: s1PayloadMatch,
        byteMatch: s1ByteMatch,
        clarity: originalClarity,
        error: s1Decoded ? undefined : 'Could not decode degraded original image.',
      },
      regenerated:
        regen && regen.ok
          ? {
              scanSuccess: true,
              scanTimeMs: s2TotalTimeMs,
              payloadMatch: regen.decodedPayload === payload,
              byteMatch: regen.byteMatch && s1ByteMatch,
              clarity: regen.clarity,
            }
          : {
              scanSuccess: false,
              scanTimeMs: s2TotalTimeMs,
              payloadMatch: false,
              byteMatch: false,
              clarity: originalClarity,
              error: regen && !regen.ok ? regen.error.message : 'Source decode failed — cannot regenerate.',
            },
    };
  });
}
