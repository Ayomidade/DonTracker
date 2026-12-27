import { Text, type TextProps, type TextStyle } from 'react-native';
import { colors, typography } from '../theme';

type AppTextProps = TextProps & {
  variant?: 'caption' | 'body' | 'button' | 'titleSm' | 'title';
  tone?: 'text' | 'muted' | 'inverse' | 'primary' | 'danger';
  align?: TextStyle['textAlign'];
};

const fontByVariant = {
  caption: typography.fontRegular,
  body: typography.fontRegular,
  button: typography.fontMedium,
  titleSm: typography.fontBold,
  title: typography.fontBold,
};

const sizeByVariant = {
  caption: typography.sizes.caption,
  body: typography.sizes.body,
  button: typography.sizes.button,
  titleSm: typography.sizes.titleSm,
  title: typography.sizes.title,
};

const toneColors = {
  text: colors.text,
  muted: colors.textMuted,
  inverse: colors.onPrimary,
  primary: colors.primary,
  danger: colors.danger,
};

export function AppText({
  variant = 'body',
  tone = 'text',
  align,
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[
        {
          color: toneColors[tone],
          fontFamily: fontByVariant[variant],
          fontSize: sizeByVariant[variant],
          textAlign: align,
          lineHeight: Math.round(sizeByVariant[variant] * 1.45),
        },
        style,
      ]}
    />
  );
}
