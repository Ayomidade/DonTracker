import { colors } from './colors';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const typography = {
  fontRegular: 'PlusJakartaSans_400Regular',
  fontMedium: 'PlusJakartaSans_500Medium',
  fontSemiBold: 'PlusJakartaSans_600SemiBold',
  fontBold: 'PlusJakartaSans_700Bold',
  sizes: {
    caption: 12,
    body: 16,
    button: 16,
    titleSm: 20,
    title: 24,
    titleLg: 28,
  },
} as const;

export const layout = {
  screenPadding: spacing.xl,
  maxContentWidth: 720,
  touchTarget: 48,
} as const;

export { colors };
