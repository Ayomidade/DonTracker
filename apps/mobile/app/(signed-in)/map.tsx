import { AppText, Card, Screen } from '../../src/components';

export default function MapPlaceholder() {
  return (
    <Screen edges={['top']}>
      <Card>
        <AppText variant="title">Map</AppText>
        <AppText tone="muted" className="mt-3">Live map is coming in Phase 4.</AppText>
      </Card>
    </Screen>
  );
}
