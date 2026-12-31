import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { View } from 'react-native';
import { AppText, Avatar, Button, Card, Screen } from '../../src/components';
import { useAuth } from '../../src/store/AuthContext';
import { removePushToken } from '../../src/services/phase6Api';

export default function ProfileScreen() {
  const { token, user, signOut } = useAuth();
  const router = useRouter();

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
        <View className="mt-5 self-start">
          <Avatar name={user?.name || 'You'} uri={user?.avatar} size={72} />
        </View>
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
