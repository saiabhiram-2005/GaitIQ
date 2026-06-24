import React, { ReactNode } from 'react';
import { View, ViewStyle, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { borderRadius, shadows } from '../theme';

interface GlassCardProps {
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  padding?: number;
  noPadding?: boolean;
  glowColor?: string;
}

export const GlassCard = ({ children, style, padding = 20, noPadding, glowColor }: GlassCardProps) => {
  const { bgGlass, bgGlassBorder, isDark } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: bgGlass,
          borderColor: bgGlassBorder,
          padding: noPadding ? 0 : padding,
          ...(glowColor ? shadows.glow(glowColor) : isDark ? shadows.card : shadows.subtle),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
