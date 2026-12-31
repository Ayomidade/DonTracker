import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { useAuth } from '../store/AuthContext';
import { savePushToken } from '../services/phase6Api';

export function usePushRegistration() {
  const { token } = useAuth();

  useEffect(() => {
    if (!token) return;
    void (async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('donreach-alerts', {
          name: 'DonReach alerts',
          importance: AndroidImportance.HIGH,
        });
      }
      const permission = await Notifications.requestPermissionsAsync();
      if (!permission.granted) {
        console.warn('Push registration failed: notification permission not granted');
        return;
      }
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;
      const push = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
      await savePushToken(token, push.data);
      await SecureStore.setItemAsync('donreach_push_token', push.data);
    })().catch((error) => console.warn('Push registration failed:', error instanceof Error ? error.message : 'Unknown error'));
  }, [token]);
}
