import { fetchApi } from './api';

export function updateProfile(token: string, data: { name?: string; phone?: string; avatar?: string; password?: string; currentPassword?: string }) {
  return fetchApi<{ user: { id: string; name: string; email: string; phone?: string; avatar?: string } }>('/users/me', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });
}

export function deleteAccount(token: string, password: string) {
  return fetchApi<null>('/users/me', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ password }),
  });
}
