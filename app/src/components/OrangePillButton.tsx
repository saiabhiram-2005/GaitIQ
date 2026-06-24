import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { colors, borderRadius, typography } from '../theme';

interface OrangePillButtonProps {
  label: string;
  onPress: () => void;
  style?: ViewStyle;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const OrangePillButton = ({ label, onPress, style, disabled, size = 'lg' }: OrangePillButtonProps) => {
  const scale = new Animated.Value(1);

  const onPressIn = () => {
    Animated.spring(scale, { toValue: 0.95, useNativeDriver: true, speed: 50, bounciness: 0 }).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const onPressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50, bounciness: 4 }).start();
  };

  const sizeStyles = {
    sm: { paddingVertical: 10, paddingHorizontal: 20, fontSize: typography.sizes.footnote },
    md: { paddingVertical: 14, paddingHorizontal: 28, fontSize: typography.sizes.subhead },
    lg: { paddingVertical: 18, paddingHorizontal: 40, fontSize: typography.sizes.headline },
  };

  const s = sizeStyles[size];

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        style={{ opacity: disabled ? 0.4 : 1 }}
      >
        <LinearGradient
          colors={[colors.brand.primary, colors.brand.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.gradient,
            {
              paddingVertical: s.paddingVertical,
              paddingHorizontal: s.paddingHorizontal,
              shadowColor: colors.brand.primary,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.45,
              shadowRadius: 16,
              elevation: 10,
            }
          ]}
        >
          <Text style={[styles.label, { fontSize: s.fontSize }]}>{label}</Text>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  gradient: {
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
