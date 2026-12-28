import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { Pressable } from 'react-native';
import { AppText, Card, Screen } from '../../src/components';
import { listAlerts, type Alert } from '../../src/services/phase6Api';
import { useAuth } from '../../src/store/AuthContext';

export default function AlertsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [alerts, setAlerts] = useState<Alert[]>([]);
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
    if (!token) return;
    try {
      const response = await listAlerts(token);
      setAlerts(response.data?.alerts || []);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load alerts');
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(useCallback(() => { void load(); }, [token]));

  return (
    <Screen edges={['top']}>
      <AppText variant="title">Alerts</AppText>
      {loading ? <AppText tone="muted" className="mt-4">Loading alerts...</AppText> : null}
      {error ? <AppText tone="danger" className="mt-4">{error}</AppText> : null}
      {!loading && !error && alerts.length === 0 ? <AppText tone="muted" className="mt-5">No alerts yet.</AppText> : null}
      {alerts.map((alert) => (
        <Pressable key={alert._id} onPress={() => router.push({ pathname: '/alert-details', params: { id: alert._id, type: alert.type, status: alert.status, place: alert.place?.name || '', user: alert.user?.name || '', createdAt: alert.createdAt } })} className="mt-3">
          <Card>
            <AppText variant="titleSm">{alert.type === 'join' ? 'Member joined' : alert.type === 'arrive' ? 'Arrival' : alert.type === 'leave' ? 'Departure' : 'SOS'}</AppText>
            <AppText tone="muted" variant="caption" className="mt-1">{alert.place?.name || alert.user?.name || alert.status}</AppText>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
