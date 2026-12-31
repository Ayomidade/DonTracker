import { fetchApi } from './api';

export type LiveLocation = {
  user: { id: string; name: string; phone?: string; avatar?: string };
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  battery?: number | null;
  recordedAt: string;
};

export async function postLocation(token: string, latitude: number, longitude: number, accuracy?: number | null, battery?: number | null) {
  return fetchApi<{ location: { latitude: number; longitude: number } | null; sharing: boolean }>('/locations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ latitude, longitude, ...(accuracy != null ? { accuracy } : {}), ...(battery != null ? { battery } : {}) }),
  });
}

export async function getCircleLocations(token: string, circleId: string) {
  return fetchApi<{ locations: LiveLocation[] }>(`/circles/${circleId}/locations`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function updateSharing(token: string, circleId: string, enabled: boolean, duration: 'off' | '15m' | '1h' | '8h' | 'until-off') {
  return fetchApi<{ sharing: { enabled: boolean; sharingUntil: string | null } }>(`/circles/${circleId}/sharing`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ enabled, duration }),
  });
}
