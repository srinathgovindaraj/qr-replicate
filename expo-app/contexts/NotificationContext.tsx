import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { NotificationToast } from '@/components/NotificationToast';
import { useSettings } from '@/hooks/useSettings';
import type { AppNotification, NotifyInput } from '@/types/notification';

const MAX_HISTORY = 20;
const AUTO_DISMISS_MS = 3200;

interface NotificationContextValue {
  history: AppNotification[];
  unreadCount: number;
  notify: (input: NotifyInput) => void;
  markAllRead: () => void;
  clearHistory: () => void;
  dismissToast: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  const [history, setHistory] = useState<AppNotification[]>([]);
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const notify = useCallback(
    (input: NotifyInput) => {
      const category = input.category ?? 'system';
      const entry: AppNotification = {
        id: `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        title: input.title,
        message: input.message,
        tone: input.tone ?? 'info',
        category,
        createdAt: Date.now(),
        read: false,
      };

      // Always record in local alert history only when master notifications are enabled
      if (!settings.notificationsEnabled) {
        return;
      }
      if (category === 'scan' && !settings.scanAlertsEnabled) {
        return;
      }

      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));
      setActiveToast(entry);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setActiveToast(null);
        timerRef.current = null;
      }, AUTO_DISMISS_MS);
    },
    [settings.notificationsEnabled, settings.scanAlertsEnabled]
  );

  const markAllRead = useCallback(() => {
    setHistory((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    dismissToast();
  }, [dismissToast]);

  const unreadCount = useMemo(
    () => history.filter((n) => !n.read).length,
    [history]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      history,
      unreadCount,
      notify,
      markAllRead,
      clearHistory,
      dismissToast,
    }),
    [history, unreadCount, notify, markAllRead, clearHistory, dismissToast]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <NotificationToast notification={activeToast} onDismiss={dismissToast} />
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
}
