export type HealthResponse = {
  success: boolean;
  data?: {
    status: string;
  };
  message?: string;
};

export async function fetchHealth(): Promise<HealthResponse> {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) {
    throw new Error('EXPO_PUBLIC_API_URL is not configured');
  }

  const response = await fetch(`${apiUrl.replace(/\/$/, '')}/api/v1/health`);
  const body = (await response.json()) as HealthResponse;
  if (!response.ok || !body.success) {
    throw new Error(body.message || `Server returned ${response.status}`);
  }

  return body;
}
