// ── Colour tokens ──
const colors = {
  // Backgrounds — layered depth system
  bg: {
    base:     '#070709',   // true near-black base
    surface:  '#0F0F15',   // card background
    elevated: '#161622',   // elevated surfaces
    overlay:  '#1E1E2E',   // modals, overlays
    subtle:   '#0A0A12',   // subtle differentiation
  },

  // Brand — electric but controlled
  brand: {
    primary:   '#05D9E8',  // electric teal (NOT cyan)
    secondary: '#FF2D78',  // hot magenta (alerts)
    tertiary:  '#7B61FF',  // deep violet (accents)
    gold:      '#FFB800',  // performance gold
  },

  // Semantic
  semantic: {
    success:  '#00E5A0',   // emerald green
    warning:  '#FF9500',   // amber
    danger:   '#FF3B5C',   // crimson
    info:     '#05D9E8',   // same as brand primary
  },

  // Text
  text: {
    primary:   '#F0F0F8',  // near-white with blue tint
    secondary: '#7A7A9A',  // muted
    tertiary:  '#3D3D5C',  // very muted
    inverse:   '#070709',  // on light surfaces
    accent:    '#05D9E8',  // highlighted values
  },

  // Borders and lines
  line: {
    subtle:   '#1A1A2E',   // barely visible
    default:  '#252540',   // standard separator
    emphasis: '#3A3A60',   // visible border
    accent:   '#05D9E826', // translucent teal border
  },

  // Data visualisation — fixed palette
  chart: {
    left:   '#05D9E8',     // left foot — teal
    right:  '#FF2D78',     // right foot — magenta
    zone1:  '#00E5A0',     // safe zone
    zone2:  '#FFB800',     // caution zone
    zone3:  '#FF3B5C',     // danger zone
    grid:   '#1A1A2E',     // chart gridlines
  },
};

// ── Typography scale ──
const type = {
  size: {
    micro:   9,
    xs:      11,
    sm:      13,
    base:    15,
    md:      17,
    lg:      20,
    xl:      24,
    xxl:     30,
    xxxl:    40,
    display: 56,
    hero:    72,
  },
  weight: {
    light:    '300' as const,
    regular:  '400' as const,
    medium:   '500' as const,
    semibold: '600' as const,
    bold:     '700' as const,
    black:    '900' as const,
  },
  tracking: {
    tight:  -0.5,
    normal:  0,
    wide:    0.5,
    wider:   1.5,
    widest:  3,
  },
};

// ── Spacing — 4pt grid ──
const space = {
  px:  1,
  0.5: 2,
  1:   4,
  2:   8,
  3:   12,
  4:   16,
  5:   20,
  6:   24,
  7:   28,
  8:   32,
  10:  40,
  12:  48,
  16:  64,
  20:  80,
};

// ── Shadows — elevation system ──
const shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 6,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 12,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 8,
  }),
};

// ── Animation timing ──
const animation = {
  fast:   150,
  normal: 250,
  slow:   400,
};

export const theme = { colors, type, space, shadow, animation };
