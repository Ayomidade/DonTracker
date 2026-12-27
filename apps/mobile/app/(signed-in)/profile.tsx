import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppText, Button, Card, Screen } from '../../src/components';
import { useAuth } from '../../src/store/AuthContext';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  async function logout() {
    await signOut();
    router.replace('/(auth)/login');
  }

  return (
    <Screen edges={['top']}>
      <Card>
        <AppText variant="title">Profile</AppText>
        <AppText className="mt-3">{user?.name}</AppText>
        <AppText tone="muted" className="mt-1">{user?.email}</AppText>
        <View className="mt-6">
          <Button title="Log out" variant="danger" onPress={logout} />
        </View>
      </Card>
    </Screen>
  );
}
