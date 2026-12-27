import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { AppText, Button, Card, Screen, TextField } from '../../src/components';
import { resetPassword } from '../../src/services/authApi';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = params.email || '';
  const router = useRouter();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    setLoading(true);
    try {
      await resetPassword(email, code, password);
      router.replace('/(auth)/login');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not reset password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Reset password</AppText>
        <View className="mt-6 gap-4">
          <TextField label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <TextField label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Reset password" onPress={submit} loading={loading} />
        </View>
      </Card>
    </Screen>
  );
}
