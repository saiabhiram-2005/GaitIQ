import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { theme } from '../theme';

interface RiskBadgeProps {
  level: 'SAFE' | 'CAUTION' | 'HIGH RISK';
}

export const RiskBadge: React.FC<RiskBadgeProps> = ({ level }) => {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (level === 'HIGH RISK') {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
    } else {
      scale.value = withTiming(1);
    }
  }, [level, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const getColor = () => {
    switch (level) {
      case 'SAFE': return theme.colors.success;
      case 'CAUTION': return theme.colors.warning;
      case 'HIGH RISK': return theme.colors.danger;
      default: return theme.colors.textSecondary;
    }
  };

  return (
    <Animated.View style={[styles.badge, { backgroundColor: getColor() + '20', borderColor: getColor() }, animatedStyle]}>
      <Text style={[styles.text, { color: getColor() }]}>{level}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: theme.spacing.s12,
    paddingVertical: theme.spacing.s4,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
  },
  text: {
    fontSize: theme.typography.sizes.xs,
    fontWeight: theme.typography.weights.bold,
  },
});
