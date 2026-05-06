import { useRef, useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

// ── usePulseAnimation ──
// Loops between minOpacity and maxOpacity continuously
export function usePulseAnimation(
  minOpacity: number = 0.3,
  maxOpacity: number = 1.0,
  duration: number = 1200
): Animated.Value {
  const anim = useRef(new Animated.Value(minOpacity)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: maxOpacity,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: minOpacity,
          duration: duration / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [anim, minOpacity, maxOpacity, duration]);

  return anim;
}

// ── useCountUp ──
// Animates number from 0 to targetValue, returns formatted string
export function useCountUp(targetValue: number, duration: number = 800): string {
  const anim = useRef(new Animated.Value(0)).current;
  const [displayValue, setDisplayValue] = useState('0');

  useEffect(() => {
    anim.setValue(0);
    const animation = Animated.timing(anim, {
      toValue: targetValue,
      duration,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: false,
    });
    animation.start();

    const listener = anim.addListener(({ value }) => {
      if (targetValue < 1 && targetValue > 0) {
        setDisplayValue(value.toFixed(2));
      } else if (targetValue < 10) {
        setDisplayValue(value.toFixed(1));
      } else {
        setDisplayValue(Math.round(value).toString());
      }
    });

    return () => {
      anim.removeListener(listener);
      animation.stop();
    };
  }, [targetValue, duration]);

  return displayValue;
}

// ── useSlideIn ──
// Slides component in from a direction with fade
export function useSlideIn(
  direction: 'top' | 'bottom' | 'left' | 'right' = 'bottom',
  delay: number = 0
): { transform: { translateY: Animated.Value }[] | { translateX: Animated.Value }[]; opacity: Animated.Value } {
  const translateY = useRef(new Animated.Value(direction === 'top' ? -30 : direction === 'bottom' ? 30 : 0)).current;
  const translateX = useRef(new Animated.Value(direction === 'left' ? -30 : direction === 'right' ? 30 : 0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(direction === 'top' || direction === 'bottom' ? translateY : translateX, {
        toValue: 0,
        duration: 400,
        delay,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        delay,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, []);

  if (direction === 'top' || direction === 'bottom') {
    return { transform: [{ translateY }] as { translateY: Animated.Value }[], opacity };
  }
  return { transform: [{ translateX }] as { translateX: Animated.Value }[], opacity };
}

// ── useScalePress ──
// Returns pressIn/pressOut handlers and animated style for press feedback
export function useScalePress(scaleTo: number = 0.96): {
  onPressIn: () => void;
  onPressOut: () => void;
  animatedStyle: { transform: { scale: Animated.Value }[] };
} {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    Animated.timing(scale, {
      toValue: scaleTo,
      duration: 150,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  };

  const onPressOut = () => {
    Animated.timing(scale, {
      toValue: 1,
      duration: 150,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  };

  return {
    onPressIn,
    onPressOut,
    animatedStyle: { transform: [{ scale }] },
  };
}

// ── useShimmer ──
// Animated shimmer for loading states
export function useShimmer(): { translateX: Animated.AnimatedInterpolation<number> } {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, [shimmerAnim]);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-300, 300],
  });

  return { translateX };
}
