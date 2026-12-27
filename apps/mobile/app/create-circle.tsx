import { useState } from 'react';
import { useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { View } from 'react-native';
import { AppText, Button, Card, Screen, TextField } from '../src/components';
import { createCircle } from '../src/services/circlesApi';
import { useAuth } from '../src/store/AuthContext';

export default function CreateCircleScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    if (!token) return setError('Session unavailable. Please log in again.');
    setLoading(true);
    try {
      const response = await createCircle(token, name.trim());
      if (response.data?.circle) {
        router.replace({ pathname: '/circle-created', params: { code: response.data.circle.inviteCode } });
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not create circle');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
        <AppText variant="title" className="mt-4">Create circle</AppText>
        <View className="mt-6 gap-4">
          <TextField label="Circle name" value={name} onChangeText={setName} />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Create" onPress={submit} loading={loading} />
        </View>
      </Card>
    </Screen>
  );
}
