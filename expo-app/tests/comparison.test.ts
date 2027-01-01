import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encode as encodePng } from 'fast-png';
import QRCode from 'qrcode';

import {
  BENCHMARK_SAMPLE_PAYLOAD,
  runSampleComparisonBenchmark,
} from '../services/comparisonBenchmark';
import {
  base64ToBytes,
  bytesEqual,
  computeImageClarity,
  computeRotationFromCorners,
  computeSquareCropRect,
  decodePngToRgba,
} from '../services/imageClarityService';
import { renderMatrixToRgba, replicateAndVerifyPayload } from '../services/qrService';

describe('QR Comparison Test — Image Analysis & Straightening', () => {
  it('computes accurate deskew rotation angle from tilted corner points', () => {
    // 10° clockwise tilt -> expects ~ -10° straightening rotation
    const rad = (10 * Math.PI) / 180;
    const corners = [
      { x: 100, y: 100 },
      { x: 100 + Math.cos(rad) * 200, y: 100 + Math.sin(rad) * 200 },
      { x: 100 + Math.cos(rad) * 200 - Math.sin(rad) * 200, y: 100 + Math.sin(rad) * 200 + Math.cos(rad) * 200 },
      { x: 100 - Math.sin(rad) * 200, y: 100 + Math.cos(rad) * 200 },
    ];
    const angle = computeRotationFromCorners(corners);
    assert.ok(angle <= -9 && angle >= -11, `Expected ~ -10 deg, got ${angle}`);
    // Negligible tilt (<1.2°) snaps to 0°
    assert.equal(
      computeRotationFromCorners([
        { x: 10, y: 10 },
        { x: 210, y: 11 },
      ]),
      0
    );
  });

  it('computes safe square crop rectangle scaled from preview to photo coordinates', () => {
    const rect = computeSquareCropRect({
      imageWidth: 3000,
      imageHeight: 4000,
      previewSize: { width: 390, height: 844 },
      bounds: {
        origin: { x: 100, y: 250 },
        size: { width: 180, height: 180 },
      },
    });
    assert.ok(rect !== null);
    assert.ok(rect.originX >= 0 && rect.originY >= 0);
    assert.ok(rect.originX + rect.width <= 3000);
    assert.ok(rect.originY + rect.height <= 4000);
    assert.ok(rect.width > 1200 && rect.height > 1200);
  });

  it('decodes lossless PNG pixels and preserves exact base64 round-trip', () => {
    const qr = QRCode.create('PNG-ROUNDTRIP-TEST', { errorCorrectionLevel: 'M' });
    const { rgba, width, height } = renderMatrixToRgba(qr.modules.data, qr.modules.size, 4, 3);
    const pngBytes = encodePng({ width, height, data: rgba, channels: 4 });
    const b64 = Buffer.from(pngBytes).toString('base64');
    const decodedB64 = base64ToBytes(b64);
    assert.equal(bytesEqual(pngBytes, decodedB64), true);

    const decodedPng = decodePngToRgba(decodedB64);
    assert.equal(decodedPng.width, width);
    assert.equal(decodedPng.height, height);
    const clarity = computeImageClarity(decodedPng.rgba, width, height);
    assert.ok(clarity.score >= 75, `Clean QR clarity should be Sharp (>=75), got ${clarity.score}`);
    assert.equal(clarity.isLowLight, false);
  });

  it('verifies exact byte-level round-trip match and timing in Scenario 2', () => {
    const outcome = replicateAndVerifyPayload(BENCHMARK_SAMPLE_PAYLOAD);
    assert.equal(outcome.ok, true);
    if (outcome.ok) {
      assert.equal(outcome.verified, true);
      assert.equal(outcome.byteMatch, true);
      assert.ok(outcome.scanTimeMs > 0);
      assert.ok(outcome.clarity.score >= 75);
      assert.equal(outcome.clarity.rating, 'Sharp');
    }
  });
});

describe('QR Comparison Test — Clean, Folded, Blurry & Low-Light Samples', () => {
  it('runs both methods across all 4 conditions and records real metrics', () => {
    const results = runSampleComparisonBenchmark(BENCHMARK_SAMPLE_PAYLOAD);
    assert.equal(results.length, 4);

    // Log measured results so test output clearly records actual numbers
    console.log('\n=== QR Comparison Test Results (Real Local Measurements) ===');
    for (const r of results) {
      console.log(
        `[${r.label}] Original Copy -> scan:${r.originalCopy.scanSuccess ? 'PASS' : 'FAIL'} time:${r.originalCopy.scanTimeMs}ms match:${r.originalCopy.byteMatch ? 'EXACT' : 'NO'} clarity:${r.originalCopy.clarity.score}/100(${r.originalCopy.clarity.rating}) sharp:${r.originalCopy.clarity.sharpness} contrast:${r.originalCopy.clarity.contrast} lum:${r.originalCopy.clarity.brightness}${r.originalCopy.clarity.isLowLight ? '[LOW-LIGHT]' : ''}`
      );
      console.log(
        `[${r.label}] Regenerated  -> scan:${r.regenerated.scanSuccess ? 'PASS' : 'FAIL'} time:${r.regenerated.scanTimeMs}ms match:${r.regenerated.byteMatch ? 'EXACT' : 'NO'} clarity:${r.regenerated.clarity.score}/100(${r.regenerated.clarity.rating}) sharp:${r.regenerated.clarity.sharpness} contrast:${r.regenerated.clarity.contrast} lum:${r.regenerated.clarity.brightness}`
      );
    }

    const clean = results.find((r) => r.condition === 'clean')!;
    const folded = results.find((r) => r.condition === 'folded')!;
    const blurry = results.find((r) => r.condition === 'blurry')!;
    const lowLight = results.find((r) => r.condition === 'low_light')!;

    assert.equal(clean.originalCopy.scanSuccess, true);
    assert.equal(clean.regenerated.byteMatch, true);
    assert.equal(lowLight.originalCopy.clarity.isLowLight, true);
    assert.ok(blurry.originalCopy.clarity.sharpness < clean.originalCopy.clarity.sharpness);
    assert.ok(folded.originalCopy.clarity.contrast <= clean.originalCopy.clarity.contrast);
    if (folded.originalCopy.scanSuccess) {
      assert.equal(folded.regenerated.byteMatch, true);
      assert.ok(folded.regenerated.clarity.score >= folded.originalCopy.clarity.score);
    }
    if (lowLight.originalCopy.scanSuccess) {
      assert.equal(lowLight.regenerated.byteMatch, true);
      assert.ok(lowLight.regenerated.clarity.score > lowLight.originalCopy.clarity.score);
    }
  });
});
