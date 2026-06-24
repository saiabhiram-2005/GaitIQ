// GaitIQ Design System — Production Grade
// Aesthetic: WHOOP × Apple Fitness × Tesla Dashboard × Biomechanics Lab

export const colors = {
  // ── Backgrounds (Dark Mode Default) ────────────────────────────────────
  bg: {
    base: '#0A0A0A',       // AMOLED black
    secondary: '#111111',  // slightly lifted surface
    card: '#181818',       // card background
    elevated: '#222222',   // pressed/elevated state
    glass: 'rgba(255,255,255,0.04)',  // glassmorphism card
    glassBorder: 'rgba(255,255,255,0.08)',
    overlay: 'rgba(0,0,0,0.6)',
    separator: 'rgba(255,255,255,0.08)',
  },

  // ── Light Mode Surfaces ────────────────────────────────────────────────
  light: {
    base: '#F7F8FA',
    secondary: '#F0F2F5',
    card: '#FFFFFF',
    elevated: '#E8EBF0',
    glass: 'rgba(255,255,255,0.85)',
    glassBorder: 'rgba(0,0,0,0.06)',
    separator: 'rgba(0,0,0,0.08)',
    overlay: 'rgba(0,0,0,0.3)',
  },

  // ── Brand / Accent ─────────────────────────────────────────────────────
  brand: {
    primary: '#FF7A1A',    // biomechanical energy orange
    secondary: '#FF9D4D',  // gradient & hover state
    primaryGlow: 'rgba(255,122,26,0.25)',
    primaryMuted: 'rgba(255,122,26,0.12)',
    // Legacy aliases (preserve compatibility with existing components)
    exercise: '#32D583',   // mapped to success green
    stand: '#FF9D4D',
    accent: '#F04438',
    teal: '#06B6D4',
    purple: '#8B5CF6',
  },

  // ── Semantic ───────────────────────────────────────────────────────────
  semantic: {
    success: '#32D583',
    successMuted: 'rgba(50,213,131,0.15)',
    warning: '#F79009',
    warningMuted: 'rgba(247,144,9,0.15)',
    danger: '#F04438',
    dangerMuted: 'rgba(240,68,56,0.15)',
    info: '#06B6D4',
    infoMuted: 'rgba(6,182,212,0.15)',
  },

  // ── Text ───────────────────────────────────────────────────────────────
  text: {
    primary: '#FFFFFF',
    secondary: '#B0B0B0',
    tertiary: '#666666',
    quaternary: 'rgba(255,255,255,0.2)',
    // Light mode overrides applied via ThemeContext
    lightPrimary: '#111111',
    lightSecondary: '#444444',
    lightTertiary: '#888888',
  },

  // ── Chart Colors ───────────────────────────────────────────────────────
  chart: {
    left: '#06B6D4',
    right: '#FF7A1A',
    grid: 'rgba(255,255,255,0.06)',
    fatigue: '#FF7A1A',
    gsi: '#32D583',
    cadence: '#8B5CF6',
    lean: '#F79009',
  },
};

export const typography = {
  fontFamily: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semiBold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
    extraBold: 'Inter_800ExtraBold',
    black: 'Inter_900Black',
    // Fallback chain — used before font loads
    fallback: 'System',
  },
  sizes: {
    largeTitle: 34,
    title1: 28,
    title2: 22,
    title3: 20,
    headline: 17,
    body: 17,
    callout: 16,
    subhead: 15,
    footnote: 13,
    caption1: 12,
    caption2: 11,
  },
  weights: {
    ultraLight: '100' as const,
    thin: '200' as const,
    light: '300' as const,
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    heavy: '800' as const,
    black: '900' as const,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  // Legacy numeric keys for backward compat
  2: 4,
  3: 6,
  4: 8,
  5: 10,
  6: 12,
  8: 16,
  10: 20,
  12: 24,
  16: 32,
  20: 40,
  24: 48,
};

export const borderRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,   // primary card radius (spec: 24–32px)
  full: 999,
};

export const shadows = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 12,
  }),
  orangeGlow: {
    shadowColor: '#FF7A1A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },
  subtle: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
};

export const theme = { colors, typography, spacing, borderRadius, shadows };
export type Theme = typeof theme;
