import type { OriginalImageMeta } from '@/types/comparison';
import type { TicketSource } from '@/types/ticket';

export interface ActiveScanSession {
  payload: string;
  source: TicketSource;
  scannedAt: number;
  originalImage?: OriginalImageMeta;
}

export type FullscreenContent =
  | { mode: 'regenerated'; payload: string; label?: string }
  | { mode: 'original'; imageUri: string; label?: string; rotationDeg?: number };

/**
 * In-memory handoff for scanned QR payloads and local original image URIs
 * between Scanner/Gallery -> Preview -> Compare -> Full-screen.
 * Avoids URL query-param encoding/truncation bugs so payloads stay 100% verbatim
 * and keeps all ticket data strictly local in memory/device storage.
 */
let currentScanSession: ActiveScanSession | null = null;
let currentFullscreenContent: FullscreenContent | null = null;

export function setActiveScanSession(session: ActiveScanSession): void {
  const next: ActiveScanSession = {
    payload: session.payload,
    source: session.source,
    scannedAt: session.scannedAt,
  };
  if (session.originalImage) {
    next.originalImage = {
      ...session.originalImage,
      cornerPoints: session.originalImage.cornerPoints
        ? session.originalImage.cornerPoints.map((pt) => ({ x: pt.x, y: pt.y }))
        : undefined,
      bounds: session.originalImage.bounds
        ? {
            origin: { ...session.originalImage.bounds.origin },
            size: { ...session.originalImage.bounds.size },
          }
        : undefined,
      previewSize: session.originalImage.previewSize
        ? { ...session.originalImage.previewSize }
        : undefined,
    };
  }
  currentScanSession = next;
}

export function getActiveScanSession(): ActiveScanSession | null {
  return currentScanSession;
}

export function clearActiveScanSession(): void {
  currentScanSession = null;
}

export function setFullscreenPayload(payload: string, label?: string): void {
  currentFullscreenContent = { mode: 'regenerated', payload, label };
}

export function setFullscreenOriginalImage(
  imageUri: string,
  label?: string,
  rotationDeg = 0
): void {
  currentFullscreenContent = { mode: 'original', imageUri, label, rotationDeg };
}

export function getFullscreenContent(): FullscreenContent | null {
  return currentFullscreenContent;
}

export function getFullscreenPayload(): { payload: string; label?: string } | null {
  if (!currentFullscreenContent || currentFullscreenContent.mode !== 'regenerated') {
    return null;
  }
  return {
    payload: currentFullscreenContent.payload,
    label: currentFullscreenContent.label,
  };
}

export function clearFullscreenPayload(): void {
  currentFullscreenContent = null;
}
