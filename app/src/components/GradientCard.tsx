import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../theme';

interface GradientCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  colors?: [string, string];
}

export const GradientCard: React.FC<GradientCardProps> = ({
  children,
  style,
  colors = [theme.colors.gradientStart, theme.colors.gradientEnd],
}) => {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.container, style]}
    >
      <View style={styles.innerCard}>
        {children}
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 2, // Border width
    borderRadius: theme.borderRadius.lg,
  },
  innerCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg - 2,
    padding: theme.spacing.s16,
  },
});
