import { useState } from 'react';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { AppText, Button, Card, Screen } from '../src/components';
import { View } from 'react-native';

const pages = [
  ['See your people', 'Know who is connected and when they reach.'],
  ['You control sharing', 'Pause or share only when you choose.'],
  ['SOS, when needed', 'Reach your circle clearly in an emergency.'],
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [page, setPage] = useState(0);

  async function finish() {
    await SecureStore.setItemAsync('donreach_onboarding', 'seen');
    router.replace('/(auth)/login');
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">{pages[page][0]}</AppText>
        <AppText tone="muted" className="mt-3">{pages[page][1]}</AppText>
        <View className="mt-8 gap-3">
          {page < pages.length - 1 ? (
            <>
              <Button title="Next" onPress={() => setPage((value) => value + 1)} />
              <Button title="Skip" variant="secondary" onPress={finish} />
            </>
          ) : (
            <Button title="Get started" onPress={finish} />
          )}
        </View>
      </Card>
    </Screen>
  );
}
