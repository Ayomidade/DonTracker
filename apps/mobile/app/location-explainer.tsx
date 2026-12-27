import { useRouter } from 'expo-router';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { AppText, Button, Card, Screen } from '../src/components';

export default function LocationExplainerScreen() {
  const router = useRouter();

  async function continueToMap() {
    await Location.requestForegroundPermissionsAsync();
    router.replace('/(signed-in)/map');
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Location sharing</AppText>
        <AppText tone="muted" className="mt-3">
          DonReach uses your location while you use the app so people in your circles can see when you have reached.
        </AppText>
        <View className="mt-6">
          <Button title="Continue" onPress={continueToMap} />
        </View>
      </Card>
    </Screen>
  );
}
