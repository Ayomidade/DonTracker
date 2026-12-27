export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data?: T;
};

export async function fetchApi<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) throw new Error('EXPO_PUBLIC_API_URL is not configured');

  let response: Response;
  try {
    response = await fetch(`${apiUrl.replace(/\/$/, '')}/api/v1${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init.headers,
      },
    });
  } catch {
    throw new Error('You appear to be offline. Check your connection and try again.');
  }

  const body = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !body.success) {
    throw new Error(body.message || `Server returned ${response.status}`);
  }
  return body;
}
