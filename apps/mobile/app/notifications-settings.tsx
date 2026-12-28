import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { AppText, Button, Card, Screen } from '../src/components';

export default function NotificationsSettingsScreen() {
  const router = useRouter();
  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">Notifications</AppText>
        <AppText tone="muted" className="mt-3">Manage place and join notifications in system settings.</AppText>
        <Button title="Open notification settings" onPress={() => Notifications.getPermissionsAsync().then(() => undefined)} />
      </Card>
    </Screen>
  );
}
