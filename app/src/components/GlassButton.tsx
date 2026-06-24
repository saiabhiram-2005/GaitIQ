import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle, Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, borderRadius, typography } from '../theme';
import { useTheme } from '../theme/ThemeContext';

interface GlassButtonProps {
  label: string;
  onPress: () => void;
  style?: ViewStyle;
  disabled?: boolean;
  accentColor?: string;
}

export const GlassButton = ({ label, onPress, style, disabled, accentColor }: GlassButtonProps) => {
  const { bgGlass, bgGlassBorder, textPrimary } = useTheme();
  const scale = new Animated.Value(1);
  const borderColor = accentColor ?? bgGlassBorder;

  const onPressIn = () => {
    Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 50 }).start();
    Haptics.selectionAsync();
  };

  const onPressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50 }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        style={[
          styles.button,
          {
            backgroundColor: bgGlass,
            borderColor,
            opacity: disabled ? 0.4 : 1,
          }
        ]}
      >
        <Text style={[styles.label, { color: accentColor ?? textPrimary }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: borderRadius.full,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: typography.sizes.headline,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
