import { AppText, Card, Screen } from '../../src/components';

export default function AlertsPlaceholder() {
  return (
    <Screen edges={['top']}>
      <AppText variant="title">Alerts</AppText>
      <Card>
        <AppText tone="muted">No alerts yet. Alerts arrive here in a later phase.</AppText>
      </Card>
    </Screen>
  );
}
