import type { AppNotification, SessionUser } from '@/types';
import { simulate } from './api';
import { db } from './db';

const visibleTo = (n: AppNotification, user: SessionUser) =>
  n.audience.includes(user.role) && (!n.employeeId || n.employeeId === user.employeeId);

export const notificationService = {
  /** TODO(API): GET /notifications (o servidor já filtra pelo usuário logado) */
  list(user: SessionUser): Promise<AppNotification[]> {
    return simulate(() =>
      db.notifications
        .all()
        .filter((n) => visibleTo(n, user))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 30),
    );
  },

  /** TODO(API): PATCH /notifications/:id { read: true } */
  markRead(id: string): Promise<void> {
    return simulate(() => {
      db.notifications.update(id, { read: true });
    });
  },

  /** TODO(API): POST /notifications/read-all */
  markAllRead(user: SessionUser): Promise<void> {
    return simulate(() => {
      db.notifications
        .all()
        .filter((n) => visibleTo(n, user) && !n.read)
        .forEach((n) => db.notifications.update(n.id, { read: true }));
    });
  },

  /**
   * Uso interno dos serviços para gerar notificações de demonstração.
   * No sistema real, quem cria notificações é o back-end (ex.: via WebSocket).
   */
  push(n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) {
    db.notifications.insert({
      ...n,
      id: `ntf-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toISOString(),
      read: false,
    });
  },
};
