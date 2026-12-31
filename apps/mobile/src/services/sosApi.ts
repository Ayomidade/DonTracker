import { fetchApi } from './api';

export function sendSos(token: string, circleId: string, latitude: number, longitude: number) {
  return fetchApi<{ alert: { _id: string } }>('/sos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ circleId, latitude, longitude }),
  });
}

export function resolveSos(token: string, alertId: string) {
  return fetchApi<unknown>(`/sos/${alertId}/resolve`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function activeSos(token: string) {
  return fetchApi<{
    alert: { _id: string; circle: string; expiresAt: string; location?: { coordinates: [number, number] } } | null;
    alerts: { _id: string; circle: string; expiresAt: string; location?: { coordinates: [number, number] } }[];
  }>('/sos/active', {
    headers: { Authorization: `Bearer ${token}` },
  });
}
