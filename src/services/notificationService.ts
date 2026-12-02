import type { AppNotification, SessionUser } from '@/types';
import { http } from './api';
import { invalidate } from './storage';

export const notificationService = {
  list: (_user?: SessionUser) => http<AppNotification[]>('/notifications'),
  async markRead(id: string) {
    await http(`/notifications/${id}`, { method: 'PATCH' });
    invalidate('notifications');
  },
  async markAllRead(_user?: SessionUser) {
    await http('/notifications/read-all', { method: 'POST' });
    invalidate('notifications');
  },
};
