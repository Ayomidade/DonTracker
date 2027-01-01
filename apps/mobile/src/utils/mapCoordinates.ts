export type LatLng = { latitude: number; longitude: number };
export type LngLat = [longitude: number, latitude: number];

export function toLngLat({ latitude, longitude }: LatLng): LngLat {
  return [longitude, latitude];
}

export function fromLngLat([longitude, latitude]: LngLat): LatLng {
  return { latitude, longitude };
}

export function createRadiusPolygon(center: LatLng, radiusMetres: number): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const earthRadiusMetres = 6_371_008.8;
  const angularDistance = radiusMetres / earthRadiusMetres;
  const latitude = center.latitude * Math.PI / 180;
  const longitude = center.longitude * Math.PI / 180;
  const coordinates: LngLat[] = [];

  for (let step = 0; step <= 64; step += 1) {
    const bearing = step / 64 * 2 * Math.PI;
    const nextLatitude = Math.asin(
      Math.sin(latitude) * Math.cos(angularDistance)
      + Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const nextLongitude = longitude + Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latitude),
      Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(nextLatitude),
    );
    coordinates.push([nextLongitude * 180 / Math.PI, nextLatitude * 180 / Math.PI]);
  }

  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [coordinates] },
    }],
  };
}
