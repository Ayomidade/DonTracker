import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { AppText, Button, Card, Screen, TextField } from '../../src/components';
import { resendCode, verifyEmail } from '../../src/services/authApi';
import { useAuth } from '../../src/store/AuthContext';

export default function VerifyScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = params.email || '';
  const router = useRouter();
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sentMessage, setSentMessage] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    setLoading(true);
    try {
      const response = await verifyEmail(email, code);
      if (response.data?.token && response.data.user) {
        await signIn(response.data.token, response.data.user);
        router.replace('/(signed-in)/map');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not verify email');
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    if (cooldown > 0) return;
    setError('');
    setSentMessage('');
    try {
      await resendCode(email, 'verify-email');
      setSentMessage('Code sent');
      setCooldown(60);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not resend code');
    }
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Verify email</AppText>
        <AppText tone="muted" className="mt-2">{email}</AppText>
        <View className="mt-6 gap-4">
          <TextField label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          {sentMessage ? <AppText tone="primary">{sentMessage}</AppText> : null}
          <Button title="Verify" onPress={submit} loading={loading} />
          <Button title={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'} variant="secondary" onPress={resend} disabled={cooldown > 0} />
        </View>
      </Card>
    </Screen>
  );
}
