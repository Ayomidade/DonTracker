import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { BACKGROUND_LOCATION_TASK, LOCATION_TRACKING_POLICY_KEY } from '../tasks/locationTrackingConstants';

export { LOCATION_TRACKING_POLICY_KEY } from '../tasks/locationTrackingConstants';

export async function setLocationTrackingPolicy(enabled: boolean, expiresAt: number | null = null) {
  await SecureStore.setItemAsync(LOCATION_TRACKING_POLICY_KEY, JSON.stringify({ enabled, expiresAt }));
}

export async function clearLocationTrackingPolicy() {
  await SecureStore.deleteItemAsync(LOCATION_TRACKING_POLICY_KEY);
}

export async function startBackgroundLocation(): Promise<boolean> {
  const [foreground, background, servicesEnabled] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Location.hasServicesEnabledAsync(),
  ]);
  if (foreground.status !== 'granted' || background.status !== 'granted' || !servicesEnabled) {
    await stopBackgroundLocation();
    return false;
  }

  const started = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  if (started) return true;
  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    distanceInterval: 50,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'DonReach location sharing',
      notificationBody: 'Your location is shared with active circles.',
    },
  });
  return true;
}

export async function stopBackgroundLocation() {
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    if (started) await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  } catch {
    // Keep sign-out and privacy actions usable if the native task is unavailable.
  }
}
