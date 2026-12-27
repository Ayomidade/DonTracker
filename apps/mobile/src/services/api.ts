export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data?: T;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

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

  let body: ApiResponse<T>;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      'The server returned a non-JSON response. Check the API URL and try again.',
      response.status,
    );
  }
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError('The server returned an unreadable response.', response.status);
  }
  if (response.status === 401) {
    unauthorizedHandler?.();
  }
  if (!response.ok || !body.success) {
    throw new ApiError(body.message || `Server returned ${response.status}`, response.status);
  }
  return body;
}
