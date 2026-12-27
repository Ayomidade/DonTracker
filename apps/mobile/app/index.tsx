import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchHealth, type HealthResponse } from '../src/services/api';

export default function HomeScreen() {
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
    <SafeAreaView className="flex-1 bg-[#FAF7F0]">
      <ScrollView contentContainerClassName="grow justify-center p-5">
        <View className="w-full max-w-xl self-center rounded-[14px] bg-white p-6 shadow-sm">
          <Text className="text-[28px] font-bold text-[#14211E]">DonReach</Text>
          <Text className="mt-2 text-base text-[#14211E]/70">Server connection</Text>

          {loading ? (
            <View className="mt-8 items-center">
              <ActivityIndicator size="large" color="#0F5C4D" />
              <Text className="mt-3 text-base text-[#14211E]/70">Checking health...</Text>
            </View>
          ) : null}

          {!loading && health ? (
            <View className="mt-8 rounded-[14px] bg-[#0F5C4D]/10 p-4">
              <Text className="text-base font-semibold text-[#0F5C4D]">Reached the server</Text>
              <Text className="mt-1 text-base text-[#14211E]">
                Status: {health.data?.status || 'unknown'}
              </Text>
            </View>
          ) : null}

          {!loading && error ? (
            <View className="mt-8 rounded-[14px] bg-[#C93338]/10 p-4">
              <Text className="text-base font-semibold text-[#C93338]">Could not reach the server</Text>
              <Text className="mt-1 text-base text-[#14211E]">{error}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={checkHealth}
            className="mt-6 min-h-[48px] items-center justify-center rounded-[14px] bg-[#0F5C4D]"
          >
            <Text className="text-base font-semibold text-white">Check again</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
