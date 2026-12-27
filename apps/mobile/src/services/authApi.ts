import { fetchApi } from './api';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  isVerified?: boolean;
};

export type AuthResult = {
  token?: string;
  user?: AuthUser;
};

export async function register(name: string, email: string, password: string, phone?: string) {
  return fetchApi<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, phone }),
  });
}

export async function verifyEmail(email: string, code: string) {
  return fetchApi<AuthResult>('/auth/verify', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  });
}

export async function resendCode(email: string, purpose: 'verify-email' | 'reset-password') {
  return fetchApi<null>('/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify({ email, purpose }),
  });
}

export async function login(email: string, password: string) {
  return fetchApi<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function forgotPassword(email: string) {
  return fetchApi<null>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(email: string, code: string, password: string) {
  return fetchApi<null>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, password }),
  });
}

export async function getMe(token: string) {
  return fetchApi<{ user: AuthUser }>('/users/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
}
