import { getDatabase } from '@/database/sqlite';
import { generateTicketId } from '@/services/payloadHash';
import type { CreateTicketInput, Ticket, TicketSource } from '@/types/ticket';

interface TicketRow {
  id: string;
  label: string;
  payload: string;
  payload_hash: string;
  payload_length: number;
  byte_length: number;
  qr_version: number | null;
  error_correction: string;
  verified: number;
  source: string;
  scanned_at: number;
  updated_at: number;
}

function mapRow(row: TicketRow): Ticket {
  const ec =
    row.error_correction === 'L' ||
    row.error_correction === 'M' ||
    row.error_correction === 'Q' ||
    row.error_correction === 'H'
      ? row.error_correction
      : 'M';
  const source: TicketSource = row.source === 'gallery' ? 'gallery' : 'camera';

  return {
    id: row.id,
    label: row.label,
    payload: row.payload,
    payloadHash: row.payload_hash,
    payloadLength: row.payload_length,
    byteLength: row.byte_length,
    qrVersion: row.qr_version,
    errorCorrection: ec,
    verified: row.verified === 1,
    source,
    scannedAt: row.scanned_at,
    updatedAt: row.updated_at,
  };
}

export async function listTickets(limit?: number): Promise<Ticket[]> {
  const db = await getDatabase();
  const rows =
    typeof limit === 'number' && limit > 0
      ? await db.getAllAsync<TicketRow>(
          'SELECT * FROM tickets ORDER BY scanned_at DESC LIMIT ?;',
          [limit]
        )
      : await db.getAllAsync<TicketRow>('SELECT * FROM tickets ORDER BY scanned_at DESC;');
  return rows.map(mapRow);
}

export async function findTicketById(id: string): Promise<Ticket | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TicketRow>('SELECT * FROM tickets WHERE id = ?;', [id]);
  return row ? mapRow(row) : null;
}

export async function findTicketByPayloadHash(payloadHash: string): Promise<Ticket | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TicketRow>(
    'SELECT * FROM tickets WHERE payload_hash = ?;',
    [payloadHash]
  );
  return row ? mapRow(row) : null;
}

export type SaveTicketResult =
  | { status: 'created'; ticket: Ticket }
  | { status: 'duplicate'; ticket: Ticket };

/**
 * Inserts a new ticket if its exact SHA-256 payload hash is not already stored.
 * Returns the existing ticket when a duplicate is detected.
 */
export async function saveTicket(input: CreateTicketInput): Promise<SaveTicketResult> {
  const existing = await findTicketByPayloadHash(input.payloadHash);
  if (existing) {
    return { status: 'duplicate', ticket: existing };
  }

  const db = await getDatabase();
  const id = generateTicketId();
  const now = Date.now();

  try {
    await db.runAsync(
      `INSERT INTO tickets (
        id, label, payload, payload_hash, payload_length, byte_length,
        qr_version, error_correction, verified, source, scanned_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.label,
        input.payload,
        input.payloadHash,
        input.payloadLength,
        input.byteLength,
        input.qrVersion,
        input.errorCorrection,
        input.verified ? 1 : 0,
        input.source,
        input.scannedAt,
        now,
      ]
    );
  } catch {
    // Handle rare race where unique payload_hash constraint triggers
    const raced = await findTicketByPayloadHash(input.payloadHash);
    if (raced) {
      return { status: 'duplicate', ticket: raced };
    }
    throw new Error('Failed to save ticket to local storage.');
  }

  return {
    status: 'created',
    ticket: {
      id,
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
    },
  };
}

export async function renameTicket(id: string, label: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE tickets SET label = ?, updated_at = ? WHERE id = ?;', [
    label,
    Date.now(),
    id,
  ]);
}

export async function deleteTicket(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM tickets WHERE id = ?;', [id]);
}

export async function clearAllTickets(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM tickets;');
}

export async function countTickets(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM tickets;');
  return row?.count ?? 0;
}
