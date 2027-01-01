import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  clearAllTickets as dbClearAllTickets,
  deleteTicket as dbDeleteTicket,
  listTickets,
  renameTicket as dbRenameTicket,
} from '@/database/ticketRepository';
import type { Ticket } from '@/types/ticket';

export function useTickets(limit?: number) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const rows = await listTickets(limit);
      setTickets(rows);
    } catch {
      setError('Unable to load saved tickets from this device.');
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const rename = useCallback(
    async (id: string, label: string) => {
      await dbRenameTicket(id, label);
      await refresh();
    },
    [refresh]
  );

  const remove = useCallback(
    async (id: string) => {
      await dbDeleteTicket(id);
      await refresh();
    },
    [refresh]
  );

  const clearAll = useCallback(async () => {
    await dbClearAllTickets();
    await refresh();
  }, [refresh]);

  return {
    tickets,
    loading,
    error,
    refresh,
    rename,
    remove,
    clearAll,
  };
}
