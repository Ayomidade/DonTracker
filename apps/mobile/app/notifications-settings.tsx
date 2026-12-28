import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { AppText, Button, Card, Screen } from '../src/components';

export default function NotificationsSettingsScreen() {
  const router = useRouter();
  const [placeAlerts, setPlaceAlerts] = useState(true);
  const [joinAlerts, setJoinAlerts] = useState(true);
  useEffect(() => {
    void (async () => {
      setPlaceAlerts((await SecureStore.getItemAsync('donreach_notify_places')) !== 'off');
      setJoinAlerts((await SecureStore.getItemAsync('donreach_notify_joins')) !== 'off');
    })();
  }, []);
  async function toggle(key: string, value: boolean, setter: (value: boolean) => void) {
    setter(value);
    await SecureStore.setItemAsync(key, value ? 'on' : 'off');
  }
  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">Notifications</AppText>
        <AppText tone="muted" className="mt-3">Manage place and join notifications in system settings.</AppText>
        <View className="mt-5 flex-row items-center justify-between">
          <AppText>Place alerts</AppText>
          <Switch value={placeAlerts} onValueChange={(value) => toggle('donreach_notify_places', value, setPlaceAlerts)} />
        </View>
        <View className="mt-3 flex-row items-center justify-between">
          <AppText>Join alerts</AppText>
          <Switch value={joinAlerts} onValueChange={(value) => toggle('donreach_notify_joins', value, setJoinAlerts)} />
        </View>
        <Button title="Open notification settings" onPress={() => Linking.openSettings()} />
      </Card>
    </Screen>
  );
}
