import { fetchApi } from './api';

export type NotificationPreferences = {
  placeAlerts: boolean;
  joinAlerts: boolean;
};

export function getNotificationPreferences(token: string) {
  return fetchApi<{ preferences: NotificationPreferences }>('/users/me/notification-preferences', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function updateNotificationPreferences(token: string, preferences: Partial<NotificationPreferences>) {
  return fetchApi<{ preferences: NotificationPreferences }>('/users/me/notification-preferences', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(preferences),
  });
}
