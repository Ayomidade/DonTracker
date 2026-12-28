import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';

export const BACKGROUND_LOCATION_TASK = 'donreach-background-location';

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const token = await SecureStore.getItemAsync('donreach_token');
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!token || !apiUrl) return;

  const locations = (data as { locations: Array<{ coords: { latitude: number; longitude: number; accuracy: number | null } }> }).locations;
  for (const location of locations) {
    const response = await fetch(`${apiUrl}/api/v1/locations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        ...(location.coords.accuracy != null ? { accuracy: location.coords.accuracy } : {}),
      }),
    }).catch(() => null);
    if (response?.status === 401) {
      const { stopBackgroundLocation } = await import('../services/backgroundLocation');
      await stopBackgroundLocation();
    }
  }
});
