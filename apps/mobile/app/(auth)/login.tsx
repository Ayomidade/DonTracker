import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { AppText, Button, Card, Screen, TextField } from '../../src/components';
import { login, resendCode } from '../../src/services/authApi';
import { useAuth } from '../../src/store/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    setLoading(true);
    try {
      const response = await login(email.trim(), password);
      if (response.data?.token && response.data.user) {
        await signIn(response.data.token, response.data.user);
        router.replace('/(signed-in)/map');
      }
    } catch (requestError) {
      if (requestError instanceof Error && /email is not verified/i.test(requestError.message)) {
        try {
          await resendCode(email.trim(), 'verify-email');
        } catch (resendError) {
          if (!(resendError instanceof Error) || !/429|wait|cooldown|too many/i.test(resendError.message)) {
            setError(resendError instanceof Error ? resendError.message : 'Could not send verification code');
            return;
          }
        }
        router.push({ pathname: '/(auth)/verify', params: { email: email.trim() } });
        return;
      }
      setError(requestError instanceof Error ? requestError.message : 'Could not log in');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Log in</AppText>
        <View className="mt-6 gap-4">
          <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
          <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Log in" onPress={submit} loading={loading} />
          <Button title="Forgot password" variant="secondary" onPress={() => router.push('/(auth)/forgot-password')} />
          <Button title="Create account" variant="secondary" onPress={() => router.push('/(auth)/sign-up')} />
        </View>
      </Card>
    </Screen>
  );
}
