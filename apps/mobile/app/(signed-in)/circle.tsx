import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { Pressable, View } from 'react-native';
import { AppText, Button, Card, Screen } from '../../src/components';
import { listCircles, type Circle } from '../../src/services/circlesApi';
import { useAuth } from '../../src/store/AuthContext';

export default function CircleTab() {
  const { token } = useAuth();
  const router = useRouter();
  const [circles, setCircles] = useState<Circle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) {
      setError('You are offline. Check your connection and try again.');
      setLoading(false);
      return;
    }
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const response = await listCircles(token);
      setCircles(response.data?.circles || []);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load circles');
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(useCallback(() => { void load(); }, [token]));
  useEffect(() => {
    if (!loading && !error && circles.length === 0) {
      router.replace('/setup');
    }
  }, [loading, error, circles.length, router]);

  return (
    <Screen edges={['top']}>
      <AppText variant="title">Circles</AppText>
      {loading ? <AppText tone="muted" className="mt-5">Loading circles...</AppText> : null}
      {error ? <AppText tone="danger" className="mt-5">{error}</AppText> : null}
      {!loading && circles.map((circle) => (
        <Pressable
          key={circle._id}
          onPress={() => router.push({ pathname: '/circle-detail', params: { id: circle._id } })}
          className="mt-4"
        >
          <Card>
            <AppText variant="titleSm">{circle.name}</AppText>
            <AppText tone="muted" className="mt-1">{circle.members.length} member{circle.members.length === 1 ? '' : 's'}</AppText>
          </Card>
        </Pressable>
      ))}
      <View className="mt-6 gap-3">
        <Button title="Create circle" onPress={() => router.push('/create-circle')} />
        <Button title="Join circle" variant="secondary" onPress={() => router.push('/join-circle')} />
        {circles[0] ? <Button title="Saved places" variant="secondary" onPress={() => router.push({ pathname: '/saved-places', params: { circleId: circles[0]._id } })} /> : null}
      </View>
    </Screen>
  );
}
