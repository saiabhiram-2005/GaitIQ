import React, { ReactNode } from 'react';
import { View, ViewStyle, Pressable, Animated } from 'react-native';
import { theme } from '../theme';
import { useSlideUpFade } from '../utils/animations';

interface AppleCardProps {
  children: ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  padding?: number;
}

export const AppleCard: React.FC<AppleCardProps> = ({ children, style, onPress, padding = 16 }) => {
  const animatedStyle = useSlideUpFade();

  const cardContent = (
    <Animated.View
      style={[
        {
          backgroundColor: theme.colors.bg.card,
          borderRadius: theme.borderRadius.md,
          padding: padding,
          overflow: 'hidden',
        },
        animatedStyle,
        style,
      ]}
    >
      {children}
    </Animated.View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        hitSlop={8}
        style={({ pressed }) => ({
          opacity: pressed ? 0.7 : 1,
        })}
      >
        {cardContent}
      </Pressable>
    );
  }

  return cardContent;
};
