import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Button, Card, EmptyState, Screen, TextField } from '../src/components';

export default function PreviewScreen() {
  const [text, setText] = useState('');
  const [password, setPassword] = useState('');

  return (
    <Screen>
      <AppText variant="title">DonReach design preview</AppText>
      <Card>
        <AppText variant="titleSm">Buttons</AppText>
        <View className="gap-4 mt-4">
          <Button title="Primary" onPress={() => undefined} />
          <Button title="Secondary" variant="secondary" onPress={() => undefined} />
          <Button title="Danger" variant="danger" onPress={() => undefined} />
          <Button title="Loading" loading onPress={() => undefined} />
          <Button title="Disabled" disabled onPress={() => undefined} />
        </View>
      </Card>

      <View className="h-5" />
      <Card>
        <AppText variant="titleSm">Text fields</AppText>
        <View className="gap-4 mt-4">
          <TextField
            label="Name"
            value={text}
            onChangeText={setText}
            placeholder="Enter your name"
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter password"
            autoComplete="password"
            returnKeyType="done"
          />
          <TextField
            label="Email"
            value=""
            onChangeText={() => undefined}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error="Enter a valid email address"
          />
        </View>
      </Card>

      <View className="h-5" />
      <Card>
        <AppText variant="titleSm">Empty state</AppText>
        <EmptyState title="E quiet here." description="Invite your people." />
      </Card>

      <View className="h-5" />
      <Card>
        <AppText variant="titleSm">Typography</AppText>
        <View className="gap-4 mt-4">
          <AppText variant="title">Title</AppText>
          <AppText variant="titleSm">Small title</AppText>
          <AppText variant="body">Body text</AppText>
          <AppText variant="caption" tone="muted">Caption text</AppText>
        </View>
      </Card>
    </Screen>
  );
}
