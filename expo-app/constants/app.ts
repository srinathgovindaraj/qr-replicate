export const APP_INFO = {
  name: 'ReQR',
  tagline: 'Scan. Save. Travel.',
  version: '1.0.0',
  databaseName: 'qr_replicate.db',
  maxLabelLength: 60,
  /**
   * Conservative UTF-8 byte ceiling for QR Version 40 with Medium (M) error correction.
   * QR Version 40-M supports up to 2,331 bytes in Byte mode.
   */
  maxPayloadBytes: 2331,
  quietZoneModules: 4,
  defaultErrorCorrection: 'M' as const,
  splashDurationMs: 1100,
  recentTicketsLimit: 5,
} as const;
