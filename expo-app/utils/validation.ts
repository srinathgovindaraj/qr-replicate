import { APP_INFO } from '@/constants/app';

/**
 * Encodes a JS string into exact UTF-8 bytes without external globals (safe in Hermes and Node).
 */
export function stringToUtf8Bytes(input: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        const pair = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
        bytes.push(
          0xf0 | (pair >> 18),
          0x80 | ((pair >> 12) & 0x3f),
          0x80 | ((pair >> 6) & 0x3f),
          0x80 | (pair & 0x3f)
        );
        i++;
      } else {
        // Unpaired high surrogate
        bytes.push(0xef, 0xbf, 0xbd);
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      // Unpaired low surrogate
      bytes.push(0xef, 0xbf, 0xbd);
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

/**
 * Checks whether a string contains unpaired UTF-16 surrogates, which cannot be preserved losslessly as UTF-8.
 */
export function hasUnpairedSurrogate(input: string): boolean {
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next < 0xdc00 || next > 0xdfff) {
        return true;
      }
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

/**
 * Detects non-printable ASCII control characters other than tab (\t), LF (\n), and CR (\r).
 * Binary QR payloads mapped to JS strings frequently contain these bytes and cannot be
 * reliably reproduced verbatim without raw binary byte-mode APIs.
 */
export function hasUnsupportedControlChars(input: string): boolean {
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    const isAllowedWhitespace = code === 0x09 || code === 0x0a || code === 0x0d;
    if ((code < 0x20 && !isAllowedWhitespace) || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates and sanitizes a user-provided ticket label (for renaming or display).
 * Note: Never call this on QR payloads!
 */
export function validateTicketLabel(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length === 0) {
    return { ok: false, error: 'Please enter a ticket name.' };
  }
  if (cleaned.length > APP_INFO.maxLabelLength) {
    return {
      ok: false,
      error: `Name must be ${APP_INFO.maxLabelLength} characters or fewer.`,
    };
  }
  return { ok: true, value: cleaned };
}

/**
 * Creates a compact, non-sensitive preview snippet of a payload without exposing excessive details.
 */
export function formatPayloadPreview(payload: string, maxChars = 48): string {
  const singleLine = payload.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxChars) {
    return singleLine;
  }
  const head = singleLine.slice(0, Math.floor(maxChars * 0.55));
  const tail = singleLine.slice(-Math.floor(maxChars * 0.3));
  return `${head}…${tail}`;
}
