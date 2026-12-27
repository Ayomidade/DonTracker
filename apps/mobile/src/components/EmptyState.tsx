import { View } from 'react-native';
import { AppText } from './AppText';

type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <View className="items-center py-8">
      <AppText variant="titleSm" align="center">
        {title}
      </AppText>
      <AppText variant="body" tone="muted" align="center" className="mt-2">
        {description}
      </AppText>
    </View>
  );
}
