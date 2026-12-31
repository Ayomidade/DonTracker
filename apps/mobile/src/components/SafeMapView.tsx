import { useImperativeHandle, type Ref } from 'react';
import { Text, View } from 'react-native';
import RNMapView, { type MapViewProps } from 'react-native-maps';

export { Circle, Marker, PROVIDER_DEFAULT } from 'react-native-maps';

export const MAPS_ENABLED = process.env.EXPO_PUBLIC_MAPS_ENABLED === 'true';

type MapView = RNMapView;

function MapView({ ref, ...props }: MapViewProps & { ref?: Ref<RNMapView> }) {
  useImperativeHandle(
    MAPS_ENABLED ? undefined : ref,
    () => ({ animateToRegion: () => {} }) as unknown as RNMapView,
    []
  );

  if (MAPS_ENABLED) return <RNMapView ref={ref} {...props} />;

  return (
    <View style={props.style} className="items-center justify-center bg-[#FAF7F0] p-5">
      <Text className="text-center text-[#14211E]">Map preview is unavailable. Enter coordinates below to place the pin.</Text>
    </View>
  );
}

export default MapView;
