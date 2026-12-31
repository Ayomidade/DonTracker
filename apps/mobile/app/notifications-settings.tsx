import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { Switch, View, Linking } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppText, Button, Card, Screen } from '../src/components';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences,
} from '../src/services/notificationPreferencesApi';
import { useAuth } from '../src/store/AuthContext';

export default function NotificationsSettingsScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [phoneNotificationsEnabled, setPhoneNotificationsEnabled] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let mounted = true;
    void getNotificationPreferences(token)
      .then((response) => {
        if (mounted) {
          setPreferences(response.data?.preferences || { placeAlerts: true, joinAlerts: true });
          setError('');
        }
      })
      .catch((requestError) => {
        if (mounted) setError(requestError instanceof Error ? requestError.message : 'Could not load notification preferences');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [token]);

  useFocusEffect(useCallback(() => {
    let mounted = true;
    void Notifications.getPermissionsAsync().then((permission) => {
      if (mounted) setPhoneNotificationsEnabled(permission.granted);
    });
    return () => { mounted = false; };
  }, []));

  async function toggle(key: keyof NotificationPreferences, value: boolean) {
    if (!token || !preferences || saving) return;
    setSaving(true);
    setError('');
    try {
      const response = await updateNotificationPreferences(token, { [key]: value });
      setPreferences(response.data?.preferences || { ...preferences, [key]: value });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save notification preference');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">Notifications</AppText>
        <AppText tone="muted" className="mt-3">
          Choose which place and circle-join alerts DonReach sends to your phone.
        </AppText>
        <View className="mt-5 flex-row items-center justify-between">
          <AppText>Place alerts</AppText>
          <Switch
            value={preferences?.placeAlerts ?? true}
            disabled={loading || saving || !preferences}
            onValueChange={(value) => { void toggle('placeAlerts', value); }}
          />
        </View>
        <View className="mt-3 flex-row items-center justify-between">
          <AppText>Join alerts</AppText>
          <Switch
            value={preferences?.joinAlerts ?? true}
            disabled={loading || saving || !preferences}
            onValueChange={(value) => { void toggle('joinAlerts', value); }}
          />
        </View>
        {error ? <AppText tone="danger" className="mt-4">{error}</AppText> : null}
        <AppText tone="muted" variant="caption" className="mt-5">
          Phone notifications: {phoneNotificationsEnabled === null ? 'Checking…' : phoneNotificationsEnabled ? 'Allowed' : 'Off'}.
        </AppText>
        <AppText tone="muted" variant="caption" className="mt-2">
          SOS alerts cannot be muted in DonReach. Your phone settings may still silence them.
        </AppText>
        <View className="mt-4">
          <Button title="Open phone notification settings" variant="secondary" onPress={() => { void Linking.openSettings(); }} />
        </View>
      </Card>
    </Screen>
  );
}
