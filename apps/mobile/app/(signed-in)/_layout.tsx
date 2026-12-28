import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/store/AuthContext';
import { usePushRegistration } from '../../src/hooks/usePushRegistration';
import { colors } from '../../src/theme';

function iconColor(color: string | number | import('react-native').NativeColorValue | null | undefined) {
  return typeof color === 'string' ? color : colors.primary;
}

export default function SignedInLayout() {
  const { token, loading } = useAuth();
  usePushRegistration();
  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-cream">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (!token) return <Redirect href="/(auth)/login" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: ({ color, size }) => <Ionicons name="map-outline" size={size} color={iconColor(color)} /> }} />
      <Tabs.Screen name="circle" options={{ title: 'Circle', tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={iconColor(color)} /> }} />
      <Tabs.Screen name="alerts" options={{ title: 'Alerts', tabBarIcon: ({ color, size }) => <Ionicons name="notifications-outline" size={size} color={iconColor(color)} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={iconColor(color)} /> }} />
    </Tabs>
  );
}
