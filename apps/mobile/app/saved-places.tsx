import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { View } from 'react-native';
import { AppText, Button, Card, Screen, TextField } from '../src/components';
import { createPlace, listPlaces, type SavedPlace } from '../src/services/phase6Api';
import { useAuth } from '../src/store/AuthContext';

export default function SavedPlacesScreen() {
  const { circleId } = useLocalSearchParams<{ circleId?: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [name, setName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radius, setRadius] = useState('100');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) {
      setError('You are offline. Check your connection and try again.');
      setLoading(false);
      return;
    }
    if (!token || !circleId) return;
    try {
      const response = await listPlaces(token, circleId);
      setPlaces(response.data?.places || []);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load places');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [circleId, token]);

  async function addPlace() {
    if (!token || !circleId) return;
    setError('');
    try {
      await createPlace(token, circleId, {
        name,
        latitude: Number(latitude),
        longitude: Number(longitude),
        radius: Number(radius),
        arrival: true,
        departure: true,
      });
      await load();
      setName('');
      setLatitude('');
      setLongitude('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not add place');
    }
  }

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <AppText variant="title" className="mt-4">Saved places</AppText>
      {loading ? <AppText tone="muted" className="mt-4">Loading places...</AppText> : null}
      {error ? <AppText tone="danger" className="mt-3">{error}</AppText> : null}
      {places.map((place) => (
        <Card>
          <AppText variant="titleSm">{place.name}</AppText>
          <AppText tone="muted" variant="caption" className="mt-1">{place.radius} m radius</AppText>
        </Card>
      ))}
      {!loading && places.length === 0 ? <AppText tone="muted" className="mt-4">No saved places yet.</AppText> : null}
      <View className="mt-5 gap-3">
        <TextField label="Name" value={name} onChangeText={setName} />
        <TextField label="Latitude" value={latitude} onChangeText={setLatitude} keyboardType="decimal-pad" />
        <TextField label="Longitude" value={longitude} onChangeText={setLongitude} keyboardType="decimal-pad" />
        <TextField label="Radius (metres)" value={radius} onChangeText={setRadius} keyboardType="number-pad" />
        <Button title="Add place" onPress={addPlace} />
      </View>
    </Screen>
  );
}
