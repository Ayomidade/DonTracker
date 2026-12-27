import { useState } from 'react';
import { useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { View } from 'react-native';
import { AppText, Button, Card, Screen, TextField } from '../src/components';
import { joinCircle } from '../src/services/circlesApi';
import { useAuth } from '../src/store/AuthContext';

export default function JoinCircleScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    if (!token) return setError('Session unavailable. Please log in again.');
    setLoading(true);
    try {
      await joinCircle(token, code.trim().toUpperCase());
      router.replace('/(signed-in)/circle');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not join circle');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
        <AppText variant="title" className="mt-4">Join circle</AppText>
        <View className="mt-6 gap-4">
          <TextField label="Invite code" value={code} onChangeText={setCode} autoCapitalize="characters" />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Join" onPress={submit} loading={loading} />
        </View>
      </Card>
    </Screen>
  );
}
