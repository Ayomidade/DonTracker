import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { View } from 'react-native';
import MapView, { Circle as MapCircle, Marker } from '../src/components/SafeMapView';
import { AppText, Button, Card, Screen, TextField } from '../src/components';
import { createPlace, deletePlace, listPlaces, updatePlace, type SavedPlace } from '../src/services/phase6Api';
import { useAuth } from '../src/store/AuthContext';

export default function SavedPlacesScreen() {
  const { circleId } = useLocalSearchParams<{ circleId?: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [name, setName] = useState('');
  const [radius, setRadius] = useState('100');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pin, setPin] = useState({ latitude: 6.5244, longitude: 3.3792 });
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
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
  }, [circleId, token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function addPlace() {
    if (!token || !circleId) return;
    setError('');
    try {
      await createPlace(token, circleId, {
        name,
        latitude: pin.latitude,
        longitude: pin.longitude,
        radius: Number(radius),
        arrival: true,
        departure: true,
      });
      await load();
      setName('');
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
        <Card key={place._id}>
          <AppText variant="titleSm">{place.name}</AppText>
          <AppText tone="muted" variant="caption" className="mt-1">{place.radius} m radius</AppText>
              <View className="mt-3 gap-2">
                <Button title="Edit" variant="secondary" onPress={() => {
                  setEditing(place._id);
                  setName(place.name);
                  setPin({ latitude: place.point.coordinates[1], longitude: place.point.coordinates[0] });
                  setRadius(String(place.radius));
                }} />
                <Button title="Delete" variant="danger" onPress={() => deletePlace(token!, place._id).then(load)} />
              </View>
        </Card>
      ))}
      {!loading && places.length === 0 ? <AppText tone="muted" className="mt-4">No saved places yet.</AppText> : null}
      <View className="mt-5 gap-3">
        <TextField label="Name" value={name} onChangeText={setName} />
        <MapView
          style={{ height: 260, width: '100%', borderRadius: 14 }}
          initialRegion={{ ...pin, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
          onPress={(event) => setPin(event.nativeEvent.coordinate)}
        >
          <Marker coordinate={pin} />
          <MapCircle center={pin} radius={Number(radius) || 100} fillColor="#0F5C4D22" strokeColor="#0F5C4D" />
        </MapView>
        <TextField label="Radius (metres)" value={radius} onChangeText={setRadius} keyboardType="number-pad" />
        <Button title={editing ? 'Save place' : 'Add place'} onPress={async () => {
          if (editing && token) {
            await updatePlace(token, editing, { name, latitude: pin.latitude, longitude: pin.longitude, radius: Number(radius) });
            setEditing(null);
            await load();
          } else {
            await addPlace();
          }
        }} />
      </View>
    </Screen>
  );
}
