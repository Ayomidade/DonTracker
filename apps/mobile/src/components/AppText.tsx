import { Text, type TextProps, type TextStyle } from 'react-native';
import { typography } from '../theme';

type AppTextProps = TextProps & {
  variant?: 'caption' | 'body' | 'button' | 'titleSm' | 'title';
  tone?: 'text' | 'muted' | 'inverse' | 'primary' | 'danger';
  align?: TextStyle['textAlign'];
  weight?: 'regular' | 'medium' | 'semiBold' | 'bold';
};

const fontByVariant = {
  caption: typography.fontRegular,
  body: typography.fontRegular,
  button: typography.fontMedium,
  titleSm: typography.fontBold,
  title: typography.fontBold,
};

const variantClasses = {
  caption: 'text-xs leading-[17px]',
  body: 'text-base leading-[23px]',
  button: 'text-base leading-[23px]',
  titleSm: 'text-xl leading-[29px]',
  title: 'text-2xl leading-[35px]',
};

const toneClasses = {
  text: 'text-ink',
  muted: 'text-muted',
  inverse: 'text-white',
  primary: 'text-reach-green',
  danger: 'text-sos-red',
};

const alignClasses = {
  auto: '',
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
  justify: 'text-justify',
};

export function AppText({
  variant = 'body',
  tone = 'text',
  align,
  weight,
  className,
  style,
  ...props
}: AppTextProps) {
  const fontFamily = weight
    ? {
        regular: typography.fontRegular,
        medium: typography.fontMedium,
        semiBold: typography.fontSemiBold,
        bold: typography.fontBold,
      }[weight]
    : fontByVariant[variant];

  return (
    <Text
      {...props}
      className={[
        variantClasses[variant],
        toneClasses[tone],
        align && align in alignClasses ? alignClasses[align as keyof typeof alignClasses] : '',
        className,
      ].filter(Boolean).join(' ')}
      style={[{ fontFamily }, style]}
    />
  );
}
