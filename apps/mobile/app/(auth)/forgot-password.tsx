import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { AppText, Button, Card, Screen, TextField } from '../../src/components';
import { forgotPassword } from '../../src/services/authApi';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      router.push({ pathname: '/(auth)/reset-password', params: { email: email.trim() } });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not request reset');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Forgot password</AppText>
        <View className="mt-6 gap-4">
          <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Send reset code" onPress={submit} loading={loading} />
        </View>
      </Card>
    </Screen>
  );
}
