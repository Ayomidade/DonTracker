import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, Button, Card, Screen } from '../src/components';

export default function AlertDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string; type?: string; status?: string; place?: string; user?: string; createdAt?: string }>();
  const router = useRouter();

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">{params.type === 'join' ? 'Member joined' : params.type === 'arrive' ? 'Arrival' : params.type === 'leave' ? 'Departure' : 'SOS'}</AppText>
        {params.user ? <AppText className="mt-3">Who: {params.user}</AppText> : null}
        {params.place ? <AppText tone="muted" className="mt-2">Place: {params.place}</AppText> : null}
        <AppText tone="muted" className="mt-2">Status: {params.status}</AppText>
        {params.createdAt ? <AppText tone="muted" className="mt-2">When: {new Date(params.createdAt).toLocaleString()}</AppText> : null}
      </Card>
    </Screen>
  );
}
