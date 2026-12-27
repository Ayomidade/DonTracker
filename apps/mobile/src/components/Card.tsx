import type { ReactNode } from 'react';
import { View } from 'react-native';

export function Card({ children }: { children: ReactNode }) {
  return (
    <View className="w-full bg-white rounded-[14px] p-6 border border-border">
      {children}
    </View>
  );
}
