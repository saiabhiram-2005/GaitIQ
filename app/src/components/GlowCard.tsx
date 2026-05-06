import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../theme';

type GlowIntensity = 'low' | 'med' | 'high';

interface GlowCardProps {
  children: React.ReactNode;
  glowColor?: string;
  intensity?: GlowIntensity;
  style?: ViewStyle;
}

const INTENSITY_MAP: Record<GlowIntensity, number> = {
  low: 0.12,
  med: 0.22,
  high: 0.36,
};

export const GlowCard: React.FC<GlowCardProps> = ({
  children,
  glowColor = theme.colors.brand.primary,
  intensity = 'low',
  style,
}) => {
  const shadowIntensity = INTENSITY_MAP[intensity];
  const glowShadow = {
    shadowColor: glowColor,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: shadowIntensity * 3,
    shadowRadius: 18,
    elevation: 10,
  };

  return (
    <View
      style={[
        styles.card,
        { borderColor: glowColor + '26' },
        glowShadow,
        style,
      ]}
    >
      {/* Inner glow gradient overlay */}
      <LinearGradient
        colors={[glowColor + '10', 'transparent']}
        style={styles.gradientOverlay}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.6 }}
        pointerEvents="none"
      />
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.bg.surface,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '60%',
    zIndex: 0,
  },
});
