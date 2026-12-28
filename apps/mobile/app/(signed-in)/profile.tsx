import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { View } from 'react-native';
import { AppText, Button, Card, Screen } from '../../src/components';
import { useAuth } from '../../src/store/AuthContext';
import { removePushToken, savePushToken } from '../../src/services/phase6Api';

export default function ProfileScreen() {
  const { token, user, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!token) return;
    void (async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('donreach-alerts', {
          name: 'DonReach alerts',
          importance: Notifications.AndroidImportance.HIGH,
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

  async function logout() {
    const pushToken = await SecureStore.getItemAsync('donreach_push_token');
    if (token && pushToken) await removePushToken(token, pushToken).catch(() => undefined);
    await SecureStore.deleteItemAsync('donreach_push_token');
    await signOut();
    router.replace('/(auth)/login');
  }

  return (
    <Screen edges={['top']}>
      <Card>
        <AppText variant="title">Profile</AppText>
        <AppText className="mt-3">{user?.name}</AppText>
        <AppText tone="muted" className="mt-1">{user?.email}</AppText>
        <View className="mt-6 gap-3">
          <Button title="Edit profile" onPress={() => router.push('/edit-profile')} />
          <Button title="Privacy" variant="secondary" onPress={() => router.push('/privacy')} />
          <Button title="Notifications" variant="secondary" onPress={() => router.push('/notifications-settings')} />
          <Button title="Delete account" variant="danger" onPress={() => router.push('/delete-account')} />
          <Button title="Log out" variant="danger" onPress={logout} />
        </View>
      </Card>
    </Screen>
  );
}
