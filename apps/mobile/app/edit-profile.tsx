import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppText, Avatar, Button, Card, Screen, TextField } from '../src/components';
import { updateProfile } from '../src/services/profileApi';
import { useAuth } from '../src/store/AuthContext';

export default function EditProfileScreen() {
  const { token, user, signIn, signOut } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function save() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      if (password && !currentPassword) {
        setError('Current password is required to change password');
        setLoading(false);
        return;
      }
      const response = await updateProfile(token, {
        name,
        phone,
        avatar,
        ...(password ? { password, currentPassword } : {}),
      });
      if (password) {
        await signOut();
        router.replace('/(auth)/login');
        return;
      }
      if (response.data?.user) await signIn(token, response.data.user);
      router.back();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update profile');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Button title="Back" variant="secondary" onPress={() => router.back()} />
      <Card>
        <AppText variant="title" className="mt-4">Edit profile</AppText>
        <View className="mt-5 gap-3">
          <View className="self-start">
            <Avatar name={name || 'You'} uri={avatar} size={72} />
          </View>
          <TextField label="Name" value={name} onChangeText={setName} />
          <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <TextField label="Photo URL" value={avatar} onChangeText={setAvatar} autoCapitalize="none" keyboardType="url" />
          <AppText tone="muted" variant="caption">Use a public HTTPS image URL. Leave blank to remove your photo.</AppText>
          <TextField label="New password (optional)" value={password} onChangeText={setPassword} secureTextEntry />
          {password ? <TextField label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry /> : null}
          {error ? <AppText tone="danger">{error}</AppText> : null}
          <Button title="Save" onPress={save} loading={loading} />
        </View>
      </Card>
    </Screen>
  );
}
