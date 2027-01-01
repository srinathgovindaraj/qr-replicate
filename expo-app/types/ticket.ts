export interface Ticket {
  id: string;
  label: string;
  payload: string;
  payloadHash: string;
  payloadLength: number;
  byteLength: number;
  qrVersion: number | null;
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
  verified: boolean;
  source: TicketSource;
  scannedAt: number;
  updatedAt: number;
}

export type TicketSource = 'camera' | 'gallery';

export interface CreateTicketInput {
  label: string;
  payload: string;
  payloadHash: string;
  payloadLength: number;
  byteLength: number;
  qrVersion: number | null;
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
  verified: boolean;
  source: TicketSource;
  scannedAt: number;
}
