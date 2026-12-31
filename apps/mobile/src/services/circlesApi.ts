import { fetchApi } from './api';

export type CircleMember = {
  user: { _id: string; name: string; email: string; phone?: string; avatar?: string } | string;
  role: 'admin' | 'member';
  sharingEnabled: boolean;
  sharingUntil?: string | null;
};

export type Circle = {
  _id: string;
  name: string;
  inviteCode: string;
  inviteExpiresAt: string;
  members: CircleMember[];
};

export async function listCircles(token: string) {
  return fetchApi<{ circles: Circle[] }>('/circles', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function createCircle(token: string, name: string) {
  return fetchApi<{ circle: Circle }>('/circles', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ name }),
  });
}

export async function joinCircle(token: string, code: string) {
  return fetchApi<{ circle: Circle }>('/circles/join', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ code }),
  });
}

export async function viewCircle(token: string, id: string) {
  return fetchApi<{ circle: Circle }>(`/circles/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function newInvite(token: string, id: string) {
  return fetchApi<{ inviteCode: string; inviteExpiresAt: string }>(`/circles/${id}/invite`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function leaveCircle(token: string, id: string) {
  return fetchApi<null>(`/circles/${id}/leave`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function removeMember(token: string, id: string, userId: string) {
  return fetchApi<null>(`/circles/${id}/members/${userId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function changeRole(token: string, id: string, userId: string, role: 'admin' | 'member') {
  return fetchApi<null>(`/circles/${id}/members/${userId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ role }),
  });
}
