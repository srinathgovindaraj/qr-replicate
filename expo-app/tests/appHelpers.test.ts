import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  clearActiveScanSession,
  clearFullscreenPayload,
  getActiveScanSession,
  getFullscreenPayload,
  setActiveScanSession,
  setFullscreenPayload,
} from '../services/scanSession';
import { buildDefaultTicketLabel, formatScanDateTime, formatTicketTimestamp } from '../utils/dateFormat';

describe('Date Formatting', () => {
  it('formats valid timestamps and handles invalid values safely', () => {
    const ts = new Date('2026-12-31T09:30:00Z').getTime();
    const formatted = formatScanDateTime(ts);
    assert.ok(formatted.includes('2026'));
    assert.equal(formatScanDateTime(Number.NaN), 'Unknown date');
  });

  it('labels same-day and yesterday timestamps cleanly', () => {
    const now = new Date(2026, 11, 31, 15, 0, 0).getTime();
    const earlierToday = new Date(2026, 11, 31, 9, 15, 0).getTime();
    const yesterday = new Date(2026, 11, 30, 18, 45, 0).getTime();

    assert.ok(formatTicketTimestamp(earlierToday, now).startsWith('Today,'));
    assert.ok(formatTicketTimestamp(yesterday, now).startsWith('Yesterday,'));
  });

  it('builds readable default ticket labels', () => {
    const label = buildDefaultTicketLabel(new Date(2026, 11, 31, 8, 30, 0).getTime());
    assert.ok(label.startsWith('Metro Ticket · '));
  });
});

describe('In-Memory Verbatim Scan Session', () => {
  it('stores and retrieves verbatim payloads containing URL-hostile characters', () => {
    const payload = 'tkt://metro?a=1&b=2+3%20#gate\nline2';
    setActiveScanSession({ payload, source: 'camera', scannedAt: 123456 });
    const session = getActiveScanSession();
    assert.deepEqual(session, { payload, source: 'camera', scannedAt: 123456 });
    clearActiveScanSession();
    assert.equal(getActiveScanSession(), null);
  });

  it('stores fullscreen payload without modification', () => {
    const payload = '  RAW  +  PAYLOAD  ';
    setFullscreenPayload(payload, 'Airport');
    assert.deepEqual(getFullscreenPayload(), { payload, label: 'Airport' });
    clearFullscreenPayload();
    assert.equal(getFullscreenPayload(), null);
  });
});
