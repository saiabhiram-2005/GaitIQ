import { useRef, useEffect } from 'react';
import { Animated } from 'react-native';

export const useSpringValue = (toValue: number, config?: Animated.SpringAnimationConfig) => {
  const animatedValue = useRef(new Animated.Value(toValue)).current;

  useEffect(() => {
    Animated.spring(animatedValue, {
      toValue,
      useNativeDriver: true,
      tension: 100,
      friction: 10,
      ...config,
    }).start();
  }, [toValue]);

  return animatedValue;
};

export const useFadeIn = (delay: number = 0) => {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 400,
      delay,
      useNativeDriver: true,
    }).start();
  }, [delay]);

  return { opacity, style: { opacity } };
};

export const useSlideUpFade = (delay: number = 0) => {
  const translateY = useRef(new Animated.Value(20)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        tension: 100,
        friction: 10,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 500,
        delay,
        useNativeDriver: true,
      })
    ]).start();
  }, [delay]);

  return { opacity, transform: [{ translateY }] };
};

export const useNumberAnimation = (value: number, duration: number = 300) => {
  const animatedValue = useRef(new Animated.Value(value)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: value,
      duration,
      useNativeDriver: false,
    }).start();
  }, [value, duration]);

  return animatedValue;
};

export const usePulse = (minVal: number, maxVal: number, duration: number) => {
  const animatedValue = useRef(new Animated.Value(minVal)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: maxVal,
          duration: duration / 2,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: minVal,
          duration: duration / 2,
          useNativeDriver: true,
        })
      ])
    ).start();
  }, [minVal, maxVal, duration]);

  return animatedValue;
};

export const useProgressAnimation = (progress: number, duration: number = 800) => {
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animatedValue, {
      toValue: progress,
      tension: 100,
      friction: 10,
      useNativeDriver: false,
    }).start();
  }, [progress, duration]);

  return animatedValue;
};
