import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { AppText, Button, Card, Screen, TextField } from '../../src/components';
import { register } from '../../src/services/authApi';

export default function SignUpScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) return setError('You are offline. Check your connection and try again.');
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password, phone.trim());
      router.push({ pathname: '/(auth)/verify', params: { email: email.trim(), purpose: 'verify-email' } });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not create account');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <AppText variant="title">Create account</AppText>
        <View className="mt-6 gap-4">
          <TextField label="Name" value={name} onChangeText={setName} autoComplete="name" />
          <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
          <TextField label="Phone (optional)" value={phone} onChangeText={setPhone} autoComplete="tel" keyboardType="phone-pad" />
          <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Create account" onPress={submit} loading={loading} />
          <Button title="Back to log in" variant="secondary" onPress={() => router.back()} />
        </View>
      </Card>
    </Screen>
  );
}
