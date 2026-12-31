import { useState } from 'react';
import { Image, View } from 'react-native';
import { AppText } from './AppText';

export function Avatar({ name, uri, size = 56 }: { name: string; uri?: string; size?: number }) {
  const [failedUri, setFailedUri] = useState('');
  const failed = uri === failedUri;
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`${name || 'Member'} profile photo`}
      className="items-center justify-center overflow-hidden rounded-full bg-reach-green"
      style={{ width: size, height: size }}
    >
      {uri && !failed ? (
        <Image source={{ uri }} onError={() => setFailedUri(uri)} style={{ width: size, height: size }} />
      ) : (
        <AppText variant="titleSm" tone="inverse">{initial}</AppText>
      )}
    </View>
  );
}
