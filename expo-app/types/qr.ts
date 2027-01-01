import type { ImageClarityMetrics } from '@/types/comparison';

export type QRErrorCode =
  | 'EMPTY_PAYLOAD'
  | 'UNSUPPORTED_CONTROL_CHARS'
  | 'PAYLOAD_TOO_LARGE'
  | 'ENCODE_FAILED'
  | 'ROUND_TRIP_MISMATCH'
  | 'ROUND_TRIP_DECODE_FAILED'
  | 'BINARY_UNSUPPORTED';

export interface QRError {
  code: QRErrorCode;
  title: string;
  message: string;
}

export interface QRVerificationResult {
  ok: true;
  payload: string;
  payloadHash: string;
  payloadLength: number;
  byteLength: number;
  moduleCount: number;
  qrVersion: number;
  errorCorrection: 'M';
  verified: true;
  byteMatch: true;
  scanTimeMs: number;
  clarity: ImageClarityMetrics;
  decodedPayload: string;
  payloadFormat: PayloadFormat;
}

export interface QRVerificationFailure {
  ok: false;
  error: QRError;
  payload?: string;
}

export type QRReplicationOutcome = QRVerificationResult | QRVerificationFailure;

export type PayloadFormat = 'numeric' | 'url' | 'json' | 'text' | 'utf8';
