import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Screen } from '../src/components';
import { fetchHealth, type HealthResponse } from '../src/services/api';
import { colors, radius, spacing } from '../src/theme';

export default function HomeScreen() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function checkHealth() {
    setLoading(true);
    setError(null);

    try {
      setHealth(await fetchHealth());
    } catch (requestError) {
      setHealth(null);
      setError(requestError instanceof Error ? requestError.message : 'Could not reach the server');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void checkHealth();
  }, []);

  return (
    <Screen>
      <Card>
        <AppText variant="title">DonReach</AppText>
        <AppText tone="muted" style={styles.subtitle}>
          Server connection
        </AppText>

        {loading ? (
          <View style={styles.status}>
            <ActivityIndicator size="large" color={colors.primary} />
            <AppText tone="muted" style={styles.statusText}>
              Checking health...
            </AppText>
          </View>
        ) : null}

        {!loading && health ? (
          <View style={[styles.status, styles.success]}>
            <AppText tone="primary" style={styles.statusTitle}>
              Reached the server
            </AppText>
            <AppText style={styles.statusText}>
              Status: {health.data?.status || 'unknown'}
            </AppText>
          </View>
        ) : null}

        {!loading && error ? (
          <View style={[styles.status, styles.failure]}>
            <AppText tone="danger" style={styles.statusTitle}>
              Could not reach the server
            </AppText>
            <AppText style={styles.statusText}>{error}</AppText>
          </View>
        ) : null}

        <View style={styles.action}>
          <Button title="Check again" onPress={checkHealth} loading={loading} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: {
    marginTop: spacing.sm,
  },
  status: {
    marginTop: spacing.xxl,
    alignItems: 'center',
  },
  statusTitle: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  statusText: {
    marginTop: spacing.sm,
  },
  success: {
    alignItems: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  failure: {
    alignItems: 'flex-start',
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  action: {
    marginTop: spacing.xl,
  },
});
