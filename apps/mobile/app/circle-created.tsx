import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Share, View } from 'react-native';
import { useState } from 'react';
import { AppText, Button, Card, Screen } from '../src/components';

export default function CircleCreatedScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = params.code || '';
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  async function copy() {
    await Clipboard.setStringAsync(code);
    setCopied(true);
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Circle created</AppText>
        <AppText tone="muted" className="mt-3">Invite code</AppText>
        <AppText variant="title" className="mt-2">{code}</AppText>
        {copied ? <AppText tone="primary" className="mt-2">Copied</AppText> : null}
        <View className="mt-6 gap-3">
          <Button title="Copy" onPress={copy} />
          <Button title="Share" variant="secondary" onPress={() => Share.share({ message: `Join my DonReach circle with code ${code}` })} />
          <Button title="Continue" onPress={() => router.replace('/(signed-in)/circle')} />
        </View>
      </Card>
    </Screen>
  );
}
