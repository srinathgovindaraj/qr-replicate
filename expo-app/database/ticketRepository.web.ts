import { generateTicketId } from '@/services/payloadHash';
import type { CreateTicketInput, Ticket } from '@/types/ticket';

const STORAGE_KEY = 'qr_replicate_tickets_v1';

function readAll(): Ticket[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Ticket[]) : [];
  } catch {
    return [];
  }
}

function writeAll(tickets: Ticket[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
  } catch {
    // Ignore storage failures
  }
}

export async function listTickets(limit?: number): Promise<Ticket[]> {
  const sorted = readAll().sort((a, b) => b.scannedAt - a.scannedAt);
  return typeof limit === 'number' && limit > 0 ? sorted.slice(0, limit) : sorted;
}

export async function findTicketById(id: string): Promise<Ticket | null> {
  return readAll().find((t) => t.id === id) ?? null;
}

export async function findTicketByPayloadHash(payloadHash: string): Promise<Ticket | null> {
  return readAll().find((t) => t.payloadHash === payloadHash) ?? null;
}

export type SaveTicketResult =
  | { status: 'created'; ticket: Ticket }
  | { status: 'duplicate'; ticket: Ticket };

export async function saveTicket(input: CreateTicketInput): Promise<SaveTicketResult> {
  const all = readAll();
  const existing = all.find((t) => t.payloadHash === input.payloadHash);
  if (existing) {
    return { status: 'duplicate', ticket: existing };
  }

  const now = Date.now();
  const ticket: Ticket = {
    id: generateTicketId(),
    label: input.label,
    payload: input.payload,
    payloadHash: input.payloadHash,
    payloadLength: input.payloadLength,
    byteLength: input.byteLength,
    qrVersion: input.qrVersion,
    errorCorrection: input.errorCorrection,
    verified: input.verified,
    source: input.source,
    scannedAt: input.scannedAt,
    updatedAt: now,
  };
  writeAll([ticket, ...all]);
  return { status: 'created', ticket };
}

export async function renameTicket(id: string, label: string): Promise<void> {
  const now = Date.now();
  writeAll(readAll().map((t) => (t.id === id ? { ...t, label, updatedAt: now } : t)));
}

export async function deleteTicket(id: string): Promise<void> {
  writeAll(readAll().filter((t) => t.id !== id));
}

export async function clearAllTickets(): Promise<void> {
  writeAll([]);
}

export async function countTickets(): Promise<number> {
  return readAll().length;
}
