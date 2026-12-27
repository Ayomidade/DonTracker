import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { spacing } from '../theme';

type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <AppText variant="titleSm" align="center">
        {title}
      </AppText>
      <AppText variant="body" tone="muted" align="center" style={styles.description}>
        {description}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
  },
  description: {
    marginTop: spacing.sm,
  },
});
