import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { AppText } from './AppText';
import { colors } from '../theme';

type TextFieldProps = Omit<TextInputProps, 'secureTextEntry'> & {
  label: string;
  error?: string;
  secureTextEntry?: boolean;
};

export function TextField({
  label,
  error,
  secureTextEntry,
  ...inputProps
}: TextFieldProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = Boolean(secureTextEntry);

  return (
    <View className="gap-2">
      <AppText variant="caption" className="font-medium">
        {label}
      </AppText>
      <View
        className={[
          'min-h-12 border border-border rounded-[14px] bg-white flex-row items-center',
          error ? 'border-sos-red' : '',
        ].filter(Boolean).join(' ')}
      >
        <TextInput
          {...inputProps}
          secureTextEntry={isPassword && !passwordVisible}
          placeholderTextColor={colors.textMuted}
          className="flex-1 min-h-12 px-4 text-base text-ink"
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
            onPress={() => setPasswordVisible((visible) => !visible)}
            className="min-w-12 min-h-12 items-center justify-center"
          >
            <AppText variant="caption" tone="primary">
              {passwordVisible ? 'Hide' : 'Show'}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
