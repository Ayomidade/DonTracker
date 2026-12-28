import { fetchApi } from './api';

export type SavedPlace = {
  _id: string;
  name: string;
  point: { coordinates: [number, number] };
  radius: number;
  alerts: { arrival: boolean; departure: boolean };
};

export type Alert = {
  _id: string;
  type: 'sos' | 'arrive' | 'leave' | 'join';
  status: 'active' | 'resolved';
  createdAt: string;
  place?: { name: string } | null;
  user?: { name: string } | null;
};

export function savePushToken(token: string, pushToken: string) {
  return fetchApi<null>('/users/me/push-token', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ token: pushToken }),
  });
}

export function removePushToken(token: string, pushToken: string) {
  return fetchApi<null>('/users/me/push-token', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ token: pushToken }),
  });
}

export function listPlaces(token: string, circleId: string) {
  return fetchApi<{ places: SavedPlace[] }>(`/circles/${circleId}/places`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createPlace(token: string, circleId: string, place: { name: string; latitude: number; longitude: number; radius: number; arrival: boolean; departure: boolean }) {
  return fetchApi<{ place: SavedPlace }>(`/circles/${circleId}/places`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(place),
  });
}

export function updatePlace(token: string, placeId: string, place: { name?: string; latitude?: number; longitude?: number; radius?: number; arrival?: boolean; departure?: boolean }) {
  return fetchApi<{ place: SavedPlace }>(`/places/${placeId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(place),
  });
}

export function deletePlace(token: string, placeId: string) {
  return fetchApi<null>(`/places/${placeId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function listAlerts(token: string) {
  return fetchApi<{ alerts: Alert[] }>('/alerts', {
    headers: { Authorization: `Bearer ${token}` },
  });
}
