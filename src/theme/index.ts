import { DarkTheme as NavDarkTheme, DefaultTheme as NavLightTheme } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { MD3DarkTheme, MD3LightTheme, useTheme, type MD3Theme } from 'react-native-paper';

// Plus Jakarta Sans, loaded in src/app/_layout.tsx. Each weight is its own font family, so styles
// pick the family and leave fontWeight alone (custom families + fontWeight render differently on
// Android, iOS and web).
export const fontFamilies = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

/** The app's colours. Screens read these (via usePalette) instead of hardcoding any colour. */
export type Palette = {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  /** Icon tiles, selected rows, info badges. */
  tint: string;
  /** "In progress" badges: a step stronger than tint, so they still show on tinted rows. */
  infoBg: string;
  background: string;
  surface: string;
  ink: string;
  muted: string;
  placeholder: string;
  border: string;
  error: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  /** Ripple / press highlight on cards. */
  ripple: string;
};

export const lightPalette: Palette = {
  primary: '#1A56DB',
  primaryLight: '#3B82F6',
  primaryDark: '#143FA6',
  tint: '#EAF1FF',
  infoBg: '#D6E4FF',
  background: '#FBFCFE',
  surface: '#FFFFFF',
  ink: '#0F172A',
  muted: '#64748B',
  placeholder: '#94A3B8',
  border: '#E2E8F0',
  error: '#DC2626',
  success: '#15803D',
  successBg: '#DCFCE7',
  warning: '#B45309',
  warningBg: '#FEF3C7',
  ripple: 'rgba(26, 86, 219, 0.12)',
};

// Not part of the reference design (it is light only): the same calm blue look for the app's
// Dark mode setting.
export const darkPalette: Palette = {
  primary: '#3B82F6',
  primaryLight: '#60A5FA',
  primaryDark: '#1A56DB',
  tint: '#16233D',
  infoBg: '#1E3A66',
  background: '#0B1220',
  surface: '#111A2B',
  ink: '#E2E8F0',
  muted: '#94A3B8',
  placeholder: '#64748B',
  border: '#1F2A3D',
  error: '#F87171',
  success: '#4ADE80',
  successBg: '#0F2A1A',
  warning: '#FBBF24',
  warningBg: '#2A1F0A',
  ripple: 'rgba(59, 130, 246, 0.18)',
};

/** The palette for the current light / dark mode. */
export function usePalette(): Palette {
  return useTheme().dark ? darkPalette : lightPalette;
}

/** Corner radii. */
export const radii = {
  badge: 8,
  tile: 11, // Icon tile in a compact card.
  sm: 14, // Inputs, compact cards, small square buttons.
  md: 16, // Main button, large icon tile.
  lg: 20, // Large menu cards.
  xl: 24, // Dialogs, login logo tile.
} as const;

/** Box-shadow values, used sparingly: separation normally comes from a 1px border. */
export const shadows = {
  card: '0px 8px 20px rgba(15, 23, 42, 0.06)',
  dropdown: '0px 8px 20px rgba(15, 23, 42, 0.08)',
  button: '0px 10px 24px rgba(26, 86, 219, 0.28)',
};

/** Logo colours (gradient from light to main blue), the same in light and dark mode. */
export const brandColors = { from: lightPalette.primaryLight, to: lightPalette.primary, on: '#FFFFFF' } as const;

/** Spacing between things. */
export const spacing = {
  screen: 24, // Side padding of every screen.
  field: 14, // Between form fields.
  compactCard: 8,
  largeCard: 16,
  afterSubtitle: 24,
} as const;

/** Widest the content of a form-style screen gets (tables get more room). */
export const CONTENT_MAX_WIDTH = 480;

// Type scale. Paper variants are mapped onto the design's sizes:
//   headlineMedium: screen title       bodyLarge: subtitle / input text
//   titleLarge: large card title       titleSmall: compact card title
//   bodySmall: secondary card line     labelSmall: status badge
type Font = MD3Theme['fonts']['bodyLarge'];
const font = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): Font => ({
  fontFamily,
  fontSize,
  lineHeight,
  letterSpacing,
  fontWeight: 'normal',
});

const fonts: MD3Theme['fonts'] = {
  ...MD3LightTheme.fonts,
  default: { fontFamily: fontFamilies.regular, fontWeight: 'normal', letterSpacing: 0 },
  displayLarge: font(fontFamilies.bold, 48, 56, -0.5),
  displayMedium: font(fontFamilies.bold, 40, 48, -0.5),
  displaySmall: font(fontFamilies.bold, 36, 44, -0.5),
  headlineLarge: font(fontFamilies.bold, 32, 40, -0.5),
  headlineMedium: font(fontFamilies.bold, 28, 36, -0.5),
  headlineSmall: font(fontFamilies.bold, 22, 30, -0.3),
  titleLarge: font(fontFamilies.semibold, 18, 26),
  titleMedium: font(fontFamilies.semibold, 16, 24),
  titleSmall: font(fontFamilies.semibold, 14, 20),
  bodyLarge: font(fontFamilies.regular, 15, 22),
  bodyMedium: font(fontFamilies.regular, 14, 20),
  bodySmall: font(fontFamilies.regular, 13, 18),
  labelLarge: font(fontFamilies.semibold, 14, 20),
  labelMedium: font(fontFamilies.medium, 13, 18),
  labelSmall: font(fontFamilies.semibold, 12, 16),
};

/** Below this window width, in portrait (phones), the type scale shrinks with the width... */
const NARROW_WIDTH = 430;
/** ...to at most this much of the normal size (a 344-wide phone and narrower). */
const MIN_FONT_SCALE = 0.8;

/**
 * How much to shrink text for a portrait window this wide, so text is smaller on narrow phones and
 * long labels stay on one line: 1 at 430 and wider (or in landscape), down to 0.8. Rounded down to
 * 0.05 steps (e.g. 412 wide -> 0.95, 393 -> 0.9, 375 -> 0.85, 360 -> 0.8), so resizing a browser
 * window doesn't rebuild the theme on every pixel.
 */
export function fontScaleFor(width: number, height: number): number {
  if (width >= NARROW_WIDTH || height <= width) return 1;
  const scale = Math.max(MIN_FONT_SCALE, width / NARROW_WIDTH);
  return Math.floor(scale * 20) / 20;
}

/**
 * The current font scale (see fontScaleFor), for the few styles with their own font size instead
 * of a theme variant: multiply the size by it.
 */
export function useFontScale(): number {
  const { width, height } = useWindowDimensions();
  return fontScaleFor(width, height);
}

/** The type scale with every size and line height multiplied by `scale`. */
function scaledFonts(scale: number): MD3Theme['fonts'] {
  if (scale === 1) return fonts;
  const scaled: Record<string, unknown> = { ...fonts };
  for (const [variant, value] of Object.entries(fonts)) {
    if (!('fontSize' in value)) continue; // `default` has no size.
    scaled[variant] = {
      ...value,
      fontSize: Math.round(value.fontSize * scale * 2) / 2,
      lineHeight: Math.round(value.lineHeight * scale),
    };
  }
  return scaled as MD3Theme['fonts'];
}

const ROUNDNESS = 14; // Inputs get 14px corners.

/**
 * Paper theme from a palette. Every colour Paper uses is set, because its defaults are purple-tinted
 * and would show in dialogs, menus and the date / time pickers.
 */
function paperTheme(base: MD3Theme, p: Palette, fontScale = 1): MD3Theme {
  return {
    ...base,
    roundness: ROUNDNESS,
    fonts: scaledFonts(fontScale),
    colors: {
      ...base.colors,
      primary: p.primary,
      onPrimary: '#FFFFFF',
      primaryContainer: p.tint,
      onPrimaryContainer: base.dark ? p.primaryLight : p.primaryDark,
      secondary: p.muted,
      onSecondary: '#FFFFFF',
      secondaryContainer: p.tint,
      onSecondaryContainer: p.primary,
      tertiary: p.primaryLight,
      onTertiary: '#FFFFFF',
      tertiaryContainer: p.tint,
      onTertiaryContainer: p.primary,
      background: p.background,
      onBackground: p.ink,
      surface: p.surface,
      onSurface: p.ink,
      surfaceVariant: p.background,
      onSurfaceVariant: p.muted,
      surfaceDisabled: base.dark ? 'rgba(226, 232, 240, 0.12)' : 'rgba(15, 23, 42, 0.08)',
      onSurfaceDisabled: base.dark ? 'rgba(226, 232, 240, 0.38)' : 'rgba(15, 23, 42, 0.38)',
      outline: p.border,
      outlineVariant: p.border,
      inverseSurface: p.ink,
      inverseOnSurface: p.surface,
      inversePrimary: p.primaryLight,
      error: p.error,
      onError: '#FFFFFF',
      errorContainer: base.dark ? '#3A1414' : '#FEE2E2',
      onErrorContainer: base.dark ? '#FECACA' : '#991B1B',
      backdrop: 'rgba(15, 23, 42, 0.4)',
      elevation: {
        level0: 'transparent',
        level1: p.surface,
        level2: p.surface,
        level3: p.surface,
        level4: p.surface,
        level5: p.surface,
      },
    },
  };
}

export const paperLightTheme = paperTheme(MD3LightTheme, lightPalette);
export const paperDarkTheme = paperTheme(MD3DarkTheme, darkPalette);

const scaledThemes = new Map<string, MD3Theme>();

/** The Paper theme for this mode and font scale (see fontScaleFor); built once per pair. */
export function paperThemeFor(isDark: boolean, fontScale: number): MD3Theme {
  if (fontScale === 1) return isDark ? paperDarkTheme : paperLightTheme;
  const key = `${isDark}-${fontScale}`;
  let theme = scaledThemes.get(key);
  if (!theme) {
    theme = isDark ? paperTheme(MD3DarkTheme, darkPalette, fontScale) : paperTheme(MD3LightTheme, lightPalette, fontScale);
    scaledThemes.set(key, theme);
  }
  return theme;
}

// Keep navigation chrome (screen background, borders, fonts) in sync with the Paper theme.
function toNavTheme<T extends typeof NavLightTheme>(nav: T, paper: MD3Theme): T {
  return {
    ...nav,
    colors: {
      ...nav.colors,
      primary: paper.colors.primary,
      background: paper.colors.background,
      card: paper.colors.surface,
      text: paper.colors.onSurface,
      border: paper.colors.outline,
      notification: paper.colors.error,
    },
    fonts: {
      regular: { fontFamily: fontFamilies.regular, fontWeight: 'normal' },
      medium: { fontFamily: fontFamilies.medium, fontWeight: 'normal' },
      bold: { fontFamily: fontFamilies.bold, fontWeight: 'normal' },
      heavy: { fontFamily: fontFamilies.bold, fontWeight: 'normal' },
    },
  };
}

export const navLightTheme = toNavTheme(NavLightTheme, paperLightTheme);
export const navDarkTheme = toNavTheme(NavDarkTheme, paperDarkTheme);
