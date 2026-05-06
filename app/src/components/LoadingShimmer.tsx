import React, { useEffect } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { theme } from '../theme';

interface LoadingShimmerProps {
  style?: ViewStyle;
}

export const LoadingShimmer: React.FC<LoadingShimmerProps> = ({ style }) => {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 1000 }),
        withTiming(0.3, { duration: 1000 })
      ),
      -1,
      true
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.shimmer, style, animatedStyle]} />
  );
};

const styles = StyleSheet.create({
  shimmer: {
    backgroundColor: theme.colors.border,
    borderRadius: theme.borderRadius.sm,
  },
});
