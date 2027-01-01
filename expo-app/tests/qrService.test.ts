import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { APP_INFO } from '../constants/app';
import { hashPayload } from '../services/payloadHash';
import { detectPayloadFormat, replicateAndVerifyPayload } from '../services/qrService';
import {
  formatPayloadPreview,
  hasUnpairedSurrogate,
  hasUnsupportedControlChars,
  stringToUtf8Bytes,
  validateTicketLabel,
} from '../utils/validation';

describe('QR Replication & Round-Trip Verification', () => {
  it('replicates and verifies numeric metro ticket payloads verbatim', () => {
    const payload = '202612310945001234567890';
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.verified, true);
      assert.equal(result.payload, payload);
      assert.equal(result.decodedPayload, payload);
      assert.equal(result.payloadFormat, 'numeric');
      assert.equal(result.errorCorrection, 'M');
      assert.ok(result.qrVersion >= 1 && result.qrVersion <= 40);
      assert.ok(result.moduleCount >= 21);
    }
  });

  it('preserves URL query strings, hashes, plus signs, and trailing spaces verbatim', () => {
    const payload = 'https://metro.example/t?id=A+B&sig=x%2Fy==#gate-2  ';
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.payload, payload);
      assert.equal(result.decodedPayload, payload);
      assert.equal(result.payloadLength, payload.length);
      assert.equal(result.payloadFormat, 'url');
    }
  });

  it('preserves signed JSON ticket payloads verbatim without reformatting', () => {
    const payload = JSON.stringify({
      t: 'CMRL-2026',
      from: 'Central',
      to: 'Airport',
      sig: 'MEQCIG9+abc123/xyz==',
      exp: 1798761600,
    });
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.payload, payload);
      assert.equal(result.decodedPayload, payload);
      assert.equal(result.payloadFormat, 'json');
    }
  });

  it('preserves multi-line payloads with allowed whitespace (LF, CR, TAB)', () => {
    const payload = 'TICKET:994812\nLINE:BLUE\r\nSEAT:\tGENERAL';
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.payload, payload);
      assert.equal(result.decodedPayload, payload);
    }
  });

  it('preserves UTF-8 non-ASCII text accurately across round-trip', () => {
    const payload = 'Metro: सेंट्रल → एयरपोर्ट · €2.50';
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.payload, payload);
      assert.equal(result.decodedPayload, payload);
      assert.equal(result.payloadFormat, 'utf8');
      assert.equal(result.byteLength, stringToUtf8Bytes(payload).length);
      assert.ok(result.byteLength > result.payloadLength);
    }
  });

  it('rejects empty payloads', () => {
    const result = replicateAndVerifyPayload('');
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, 'EMPTY_PAYLOAD');
    }
  });

  it('rejects payloads containing unsupported control characters / binary bytes', () => {
    const payload = 'TKT\u0000BINARY\u0007DATA';
    assert.equal(hasUnsupportedControlChars(payload), true);
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, 'UNSUPPORTED_CONTROL_CHARS');
    }
  });

  it('rejects payloads with unpaired UTF-16 surrogates', () => {
    const payload = 'BAD\uD800SURROGATE';
    assert.equal(hasUnpairedSurrogate(payload), true);
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, 'BINARY_UNSUPPORTED');
    }
  });

  it('rejects payloads exceeding QR Version 40-M byte capacity', () => {
    const payload = 'A'.repeat(APP_INFO.maxPayloadBytes + 1);
    const result = replicateAndVerifyPayload(payload);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.code, 'PAYLOAD_TOO_LARGE');
    }
  });

  it('produces identical SHA-256 hashes for duplicate payloads and distinct hashes for 1-char diffs', () => {
    const a = 'METRO-TICKET-ID-001|SIG=ABCD';
    const b = 'METRO-TICKET-ID-001|SIG=ABCD';
    const c = 'METRO-TICKET-ID-001|SIG=ABCE';
    assert.equal(hashPayload(a), hashPayload(b));
    assert.notEqual(hashPayload(a), hashPayload(c));
    // Known NIST SHA-256 vector for "abc"
    assert.equal(
      hashPayload('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });
});

describe('Validation & Formatting Helpers', () => {
  it('validates ticket labels cleanly without mutating payloads', () => {
    assert.deepEqual(validateTicketLabel('  Morning   Express  '), {
      ok: true,
      value: 'Morning Express',
    });
    assert.equal(validateTicketLabel('   ').ok, false);
    assert.equal(validateTicketLabel('x'.repeat(APP_INFO.maxLabelLength + 1)).ok, false);
  });

  it('detects payload format accurately', () => {
    assert.equal(detectPayloadFormat('123456'), 'numeric');
    assert.equal(detectPayloadFormat('https://transit.app/t/1'), 'url');
    assert.equal(detectPayloadFormat('{"ticket":1}'), 'json');
    assert.equal(detectPayloadFormat('PLAIN-CODE-123'), 'text');
    assert.equal(detectPayloadFormat('சென்னை மெட்ரோ'), 'utf8');
  });

  it('truncates long payload previews without losing head/tail context', () => {
    const long = 'PREFIX_' + 'X'.repeat(80) + '_SUFFIX';
    const preview = formatPayloadPreview(long, 32);
    assert.ok(preview.includes('PREFIX_'));
    assert.ok(preview.includes('SUFFIX'));
    assert.ok(preview.includes('…'));
  });
});
