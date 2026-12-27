import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppText, Button, Card, Screen } from '../src/components';
import { fetchHealth, type HealthResponse } from '../src/services/api';
import { colors } from '../src/theme';

export default function HomeScreen() {
  const router = useRouter();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function checkHealth() {
    setLoading(true);
    setError(null);

    try {
      setHealth(await fetchHealth());
    } catch (requestError) {
      setHealth(null);
      setError(requestError instanceof Error ? requestError.message : 'Could not reach the server');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void checkHealth();
  }, []);

  return (
    <Screen>
      <Card>
        <AppText variant="title">DonReach</AppText>
        <AppText tone="muted" className="mt-2">
          Server connection
        </AppText>

        {loading ? (
          <View className="mt-8 items-center">
            <ActivityIndicator size="large" color={colors.primary} />
            <AppText tone="muted" className="mt-2">
              Checking health...
            </AppText>
          </View>
        ) : null}

        {!loading && health ? (
          <View className="mt-8 items-start rounded-[14px] bg-primary-soft p-4">
            <AppText tone="primary" className="font-semibold">
              Reached the server
            </AppText>
            <AppText className="mt-2">
              Status: {health.data?.status || 'unknown'}
            </AppText>
          </View>
        ) : null}

        {!loading && error ? (
          <View className="mt-8 items-start rounded-[14px] bg-danger-soft p-4">
            <AppText tone="danger" className="font-semibold">
              Could not reach the server
            </AppText>
            <AppText className="mt-2">{error}</AppText>
          </View>
        ) : null}

        <View className="mt-5">
          <Button title="Check again" onPress={checkHealth} loading={loading} />
        </View>
        <View className="mt-3">
          <Button title="Open design preview" variant="secondary" onPress={() => router.push('/preview')} />
        </View>
      </Card>
    </Screen>
  );
}
