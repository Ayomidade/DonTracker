import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { AppText, Button, Card, Screen, TextField } from '../src/components';
import { deleteAccount } from '../src/services/profileApi';
import { useAuth } from '../src/store/AuthContext';

export default function DeleteAccountScreen() {
  const { token, signOut } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function confirm() {
    Alert.alert('Delete account?', 'This deletes your account and removes you from circles.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: removeAccount },
    ]);
  }

  async function removeAccount() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      await deleteAccount(token, password);
      await signOut();
      router.replace('/(auth)/login');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete account');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">Delete account</AppText>
        <AppText tone="muted" className="mt-3">Confirm with your password. You must hand over any circle you are the sole admin of.</AppText>
        <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry />
        {error ? <AppText tone="danger" className="mt-3">{error}</AppText> : null}
        <Button title="Delete account" variant="danger" onPress={confirm} loading={loading} />
      </Card>
    </Screen>
  );
}
