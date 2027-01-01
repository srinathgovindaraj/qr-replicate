export type NotificationTone = 'success' | 'info' | 'warning' | 'error';

export type NotificationCategory = 'scan' | 'ticket' | 'system';

export interface AppNotification {
  id: string;
  title: string;
  message?: string;
  tone: NotificationTone;
  category: NotificationCategory;
  createdAt: number;
  read: boolean;
}

export interface NotifyInput {
  title: string;
  message?: string;
  tone?: NotificationTone;
  category?: NotificationCategory;
}
