/**
 * Formats a Unix epoch timestamp (ms) into a concise human-readable scan date and time.
 */
export function formatScanDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown date';
  }
  const datePart = date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart}, ${timePart}`;
}

/**
 * Formats a timestamp relative to today for compact ticket rows.
 */
export function formatTicketTimestamp(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp);
  const current = new Date(now);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown';
  }

  const sameDay =
    date.getFullYear() === current.getFullYear() &&
    date.getMonth() === current.getMonth() &&
    date.getDate() === current.getDate();

  const timePart = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (sameDay) {
    return `Today, ${timePart}`;
  }

  const yesterday = new Date(current);
  yesterday.setDate(current.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) {
    return `Yesterday, ${timePart}`;
  }

  const datePart = date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
  return `${datePart}, ${timePart}`;
}

/**
 * Generates a clean default label for a newly scanned ticket.
 */
export function buildDefaultTicketLabel(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return 'Metro Ticket';
  }
  const datePart = date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
  const timePart = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `Metro Ticket · ${datePart} ${timePart}`;
}
