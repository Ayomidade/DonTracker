import { ActivityIndicator, Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { colors } from '../theme';

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const classes =
    variant === 'danger'
      ? 'bg-sos-red border-sos-red'
      : variant === 'secondary'
        ? 'bg-white border-reach-green'
        : 'bg-reach-green border-reach-green';
  const foreground =
    variant === 'secondary' ? 'text-reach-green' : 'text-white';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      className={`min-h-12 border rounded-[14px] px-5 items-center justify-center ${classes} ${isDisabled ? 'opacity-55' : 'opacity-100 active:opacity-85'}`}
    >
      {loading ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator color={variant === 'secondary' ? colors.primary : colors.onPrimary} />
          <AppText variant="button" tone={variant === 'secondary' ? 'primary' : 'inverse'}>
            {title}
          </AppText>
        </View>
      ) : (
        <AppText variant="button" className={foreground}>
          {variant === 'secondary' ? title : title}
        </AppText>
      )}
    </Pressable>
  );
}
