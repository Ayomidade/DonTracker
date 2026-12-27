import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppText, Button, Card, Screen } from '../../src/components';
import { useAuth } from '../../src/store/AuthContext';

export default function SignedInScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  async function logout() {
    await signOut();
    router.replace('/(auth)/login');
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Welcome{user?.name ? `, ${user.name}` : ''}</AppText>
        <AppText tone="muted" className="mt-2">{user?.email}</AppText>
        <View className="mt-6">
          <Button title="Log out" variant="danger" onPress={logout} />
        </View>
      </Card>
    </Screen>
  );
}
