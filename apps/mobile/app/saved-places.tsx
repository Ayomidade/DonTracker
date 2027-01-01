import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { Alert, Switch, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, ViewAnnotation, type CameraRef } from '@maplibre/maplibre-react-native';
import { AppText, Button, Card, Screen, TextField } from '../src/components';
import { createPlace, deletePlace, listPlaces, updatePlace, type SavedPlace } from '../src/services/phase6Api';
import { viewCircle } from '../src/services/circlesApi';
import { useAuth } from '../src/store/AuthContext';
import { createRadiusPolygon, fromLngLat, toLngLat } from '../src/utils/mapCoordinates';

const mapStyle = 'https://tiles.openfreemap.org/styles/liberty';

export default function SavedPlacesScreen() {
  const { circleId } = useLocalSearchParams<{ circleId?: string }>();
  const { token, user } = useAuth();
  const router = useRouter();
  const cameraRef = useRef<CameraRef>(null);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [name, setName] = useState('');
  const [radius, setRadius] = useState('100');
  const [arrival, setArrival] = useState(true);
  const [departure, setDeparture] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pin, setPin] = useState({ latitude: 6.5244, longitude: 3.3792 });
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !circleId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setIsAdmin(false);
    const network = await NetInfo.fetch();
    if (!network.isConnected) {
      setError('You are offline. Check your connection and try again.');
      setLoading(false);
      return;
    }
    try {
      const [placesResponse, circleResponse] = await Promise.all([
        listPlaces(token, circleId),
        viewCircle(token, circleId),
      ]);
      setPlaces(placesResponse.data?.places || []);
      const member = circleResponse.data?.circle.members.find((item) =>
        (typeof item.user === 'string' ? item.user : item.user._id) === user?.id);
      setIsAdmin(member?.role === 'admin');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load places');
    } finally {
      setLoading(false);
    }
  }, [circleId, token, user?.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  function resetForm() {
    setEditing(null);
    setName('');
    setRadius('100');
    setArrival(true);
    setDeparture(true);
  }

  async function savePlace() {
    if (!token || !circleId) return;
    const numericRadius = Number(radius);
    const { latitude, longitude } = pin;
    if (!name.trim() || numericRadius < 20 || numericRadius > 5000 || !Number.isFinite(numericRadius)) {
      setError('Enter a name and a radius between 20 and 5000 metres.');
      return;
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      setError('Enter a valid latitude and longitude.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const place = { name: name.trim(), latitude, longitude, radius: numericRadius, arrival, departure };
      if (editing) await updatePlace(token, editing, place);
      else await createPlace(token, circleId, place);
      resetForm();
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save place');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(place: SavedPlace) {
    if (!token) return;
    Alert.alert('Delete saved place?', `Remove ${place.name} and its arrival and departure alerts?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await deletePlace(token, place._id);
          if (editing === place._id) resetForm();
          await load();
        } catch (requestError) {
          setError(requestError instanceof Error ? requestError.message : 'Could not delete place');
        }
      } },
    ]);
  }

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <AppText variant="title" className="mt-4">Saved places</AppText>
      <AppText tone="muted" variant="caption" className="mt-2">
        {isAdmin ? 'Tap the map to move the pin. Circle admins can edit these places.' : 'Places and alert settings shared with this circle.'}
      </AppText>
      {loading ? <AppText tone="muted" className="mt-4">Loading places…</AppText> : null}
      {error ? <AppText tone="danger" className="mt-3">{error}</AppText> : null}
      {places.map((place) => (
        <Card key={place._id}>
          <AppText variant="titleSm">{place.name}</AppText>
          <AppText tone="muted" variant="caption" className="mt-1">{place.radius} m radius · {place.alerts.arrival || place.alerts.departure ? `${[place.alerts.arrival ? 'arrival' : '', place.alerts.departure ? 'departure' : ''].filter(Boolean).join(' and ')} alerts` : 'no alerts'}</AppText>
          {isAdmin ? (
            <View className="mt-3 gap-2">
              <Button title="Edit" variant="secondary" onPress={() => {
                setEditing(place._id);
                setName(place.name);
                const nextPin = { latitude: place.point.coordinates[1], longitude: place.point.coordinates[0] };
                setPin(nextPin);
                cameraRef.current?.easeTo({ center: toLngLat(nextPin), zoom: 14, duration: 350 });
                setRadius(String(place.radius));
                setArrival(place.alerts.arrival);
                setDeparture(place.alerts.departure);
              }} />
              <Button title="Delete" variant="danger" onPress={() => confirmDelete(place)} />
            </View>
          ) : null}
        </Card>
      ))}
      {!loading && places.length === 0 ? <AppText tone="muted" className="mt-4">No saved places yet.</AppText> : null}
      {isAdmin ? (
        <View className="mt-5 gap-3">
          <AppText variant="titleSm">{editing ? 'Edit place' : 'Add a place'}</AppText>
          <TextField label="Name" value={name} onChangeText={setName} />
          <AppText tone="muted" variant="caption">Tap the map or drag the pin to place it.</AppText>
          <Map
            style={{ height: 260, width: '100%', borderRadius: 14, overflow: 'hidden' }}
            mapStyle={mapStyle}
            attribution
            attributionPosition={{ bottom: 8, right: 8 }}
            onPress={(event) => setPin(fromLngLat(event.nativeEvent.lngLat))}
          >
            <Camera ref={cameraRef} initialViewState={{ center: toLngLat(pin), zoom: 13 }} />
            <GeoJSONSource id="saved-place-radius" data={createRadiusPolygon(pin, Number(radius) || 100)}>
              <Layer id="saved-place-radius-fill" type="fill" paint={{ 'fill-color': '#0F5C4D', 'fill-opacity': 0.14 }} />
              <Layer id="saved-place-radius-outline" type="line" paint={{ 'line-color': '#0F5C4D', 'line-width': 2 }} />
            </GeoJSONSource>
            <ViewAnnotation
              lngLat={toLngLat(pin)}
              anchor="center"
              draggable
              onDragEnd={(event) => setPin(fromLngLat(event.nativeEvent.lngLat))}
            >
              <View className="h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-reach-green">
                <View className="h-2 w-2 rounded-full bg-white" />
              </View>
            </ViewAnnotation>
          </Map>
          <TextField label="Radius (metres)" value={radius} onChangeText={setRadius} keyboardType="number-pad" />
          <View className="flex-row items-center justify-between">
            <AppText>Arrival alerts</AppText>
            <Switch value={arrival} onValueChange={setArrival} />
          </View>
          <View className="flex-row items-center justify-between">
            <AppText>Departure alerts</AppText>
            <Switch value={departure} onValueChange={setDeparture} />
          </View>
          <Button title={editing ? 'Save changes' : 'Add place'} loading={saving} onPress={() => { void savePlace(); }} />
          {editing ? <Button title="Cancel edit" variant="secondary" onPress={resetForm} /> : null}
        </View>
      ) : null}
    </Screen>
  );
}
