import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, EmptyState, Screen, TextField } from '../src/components';
import { spacing } from '../src/theme';

export default function PreviewScreen() {
  const [text, setText] = useState('');
  const [password, setPassword] = useState('');

  return (
    <Screen>
      <AppText variant="title">DonReach design preview</AppText>
      <Card>
        <AppText variant="titleSm">Buttons</AppText>
        <View style={styles.section}>
          <Button title="Primary" onPress={() => undefined} />
          <Button title="Secondary" variant="secondary" onPress={() => undefined} />
          <Button title="Danger" variant="danger" onPress={() => undefined} />
          <Button title="Loading" loading onPress={() => undefined} />
          <Button title="Disabled" disabled onPress={() => undefined} />
        </View>
      </Card>

      <View style={styles.gap} />
      <Card>
        <AppText variant="titleSm">Text fields</AppText>
        <View style={styles.section}>
          <TextField
            label="Name"
            value={text}
            onChangeText={setText}
            placeholder="Enter your name"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter password"
          />
          <TextField
            label="Email"
            value=""
            onChangeText={() => undefined}
            keyboardType="email-address"
            error="Enter a valid email address"
          />
        </View>
      </Card>

      <View style={styles.gap} />
      <Card>
        <AppText variant="titleSm">Empty state</AppText>
        <EmptyState
          title="E quiet here."
          description="Invite your people."
        />
      </Card>

      <View style={styles.gap} />
      <Card>
        <AppText variant="titleSm">Typography</AppText>
        <View style={styles.section}>
          <AppText variant="title">Title</AppText>
          <AppText variant="titleSm">Small title</AppText>
          <AppText variant="body">Body text</AppText>
          <AppText variant="caption" tone="muted">Caption text</AppText>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.lg,
    marginTop: spacing.lg,
  },
  gap: {
    height: spacing.xl,
  },
});
