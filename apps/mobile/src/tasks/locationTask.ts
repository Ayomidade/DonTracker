import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import { BACKGROUND_LOCATION_TASK, LOCATION_TRACKING_POLICY_KEY } from './locationTrackingConstants';

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const rawPolicy = await SecureStore.getItemAsync(LOCATION_TRACKING_POLICY_KEY);
  let policy: { enabled: boolean; expiresAt: number | null } | null = null;
  try {
    policy = rawPolicy ? JSON.parse(rawPolicy) as { enabled: boolean; expiresAt: number | null } : null;
  } catch {
    policy = null;
  }
  if (!policy?.enabled || (policy.expiresAt != null && policy.expiresAt <= Date.now())) {
    const { stopBackgroundLocation } = await import('../services/backgroundLocation');
    await SecureStore.setItemAsync(LOCATION_TRACKING_POLICY_KEY, JSON.stringify({ enabled: false, expiresAt: null }));
    await stopBackgroundLocation();
    return;
  }
  const token = await SecureStore.getItemAsync('donreach_token');
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!token || !apiUrl) {
    const { stopBackgroundLocation } = await import('../services/backgroundLocation');
    await SecureStore.setItemAsync(LOCATION_TRACKING_POLICY_KEY, JSON.stringify({ enabled: false, expiresAt: null }));
    await stopBackgroundLocation();
    return;
  }

  const locations = (data as { locations: { coords: { latitude: number; longitude: number; accuracy: number | null } }[] }).locations;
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
      await SecureStore.setItemAsync(LOCATION_TRACKING_POLICY_KEY, JSON.stringify({ enabled: false, expiresAt: null }));
      await stopBackgroundLocation();
    }
  }
});
