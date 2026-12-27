import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppText, Button, Card, Screen } from '../src/components';
import { useAuth } from '../src/store/AuthContext';

export default function SetupScreen() {
  const router = useRouter();
  const { token, loading } = useAuth();
  if (loading) return null;
  if (!token) return <Redirect href="/(auth)/login" />;

  return (
    <Screen>
      <Card>
        <AppText variant="title">Set up a circle</AppText>
        <AppText tone="muted" className="mt-3">Create your own circle or join people you trust.</AppText>
        <View className="mt-6 gap-3">
          <Button title="Create circle" onPress={() => router.push('/create-circle')} />
          <Button title="Join circle" variant="secondary" onPress={() => router.push('/join-circle')} />
        </View>
      </Card>
    </Screen>
  );
}
