import { useState } from 'react';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { AppText, Button, Card, Screen } from '../src/components';
import { listCircles } from '../src/services/circlesApi';
import { updateSharing } from '../src/services/liveApi';
import { useAuth } from '../src/store/AuthContext';
import { stopBackgroundLocation } from '../src/services/backgroundLocation';

export default function PrivacyScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function pauseAll() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const response = await listCircles(token);
      for (const circle of response.data?.circles || []) {
        await updateSharing(token, circle._id, false, 'off');
      }
      await stopBackgroundLocation();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not pause sharing');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">Privacy</AppText>
        <AppText tone="muted" className="mt-3">Choose who can see your location and manage permissions.</AppText>
        {error ? <AppText tone="danger" className="mt-3">{error}</AppText> : null}
        <Button title="Pause sharing in all circles" variant="danger" onPress={pauseAll} loading={loading} />
        <Button title="Open location settings" variant="secondary" onPress={() => Linking.openSettings()} />
      </Card>
    </Screen>
  );
}
