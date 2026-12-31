import { useRouter } from 'expo-router';
import { View } from 'react-native';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { AppText, Button, Card, Screen } from '../src/components';

export default function LocationExplainerScreen() {
  const router = useRouter();

  async function continueToMap() {
    await Location.requestForegroundPermissionsAsync();
    await SecureStore.setItemAsync('donreach_location_explainer_seen', 'seen');
    router.replace('/(signed-in)/map');
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Location sharing</AppText>
        <AppText tone="muted" className="mt-3">
          DonReach uses your location while you use the app when you share with a circle. You can choose background updates later from the sharing controls.
        </AppText>
        <View className="mt-6">
          <Button title="Continue" onPress={continueToMap} />
        </View>
      </Card>
    </Screen>
  );
}
