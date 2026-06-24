import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet, Easing } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { colors, typography } from '../theme';
import { useTheme } from '../theme/ThemeContext';

interface MovementScoreRingProps {
  score: number; // 0–100
  size?: number;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const MovementScoreRing = ({ score, size = 200 }: MovementScoreRingProps) => {
  const { textPrimary, textSecondary } = useTheme();
  const radius = (size - 24) / 2;
  const circumference = 2 * Math.PI * radius;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: score / 100,
      duration: 1200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [score]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.6, duration: 1500, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  const scoreColor =
    score >= 80 ? colors.semantic.success :
    score >= 60 ? colors.brand.primary :
    score >= 40 ? colors.semantic.warning :
    colors.semantic.danger;

  const label =
    score >= 80 ? 'Excellent' :
    score >= 60 ? 'Good' :
    score >= 40 ? 'Monitor' :
    'High Risk';

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFillObject}>
        <Defs>
          <SvgLinearGradient id="scoreGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.brand.primary} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.brand.secondary} stopOpacity="1" />
          </SvgLinearGradient>
        </Defs>
        {/* Track */}
        <Circle
          cx={size / 2} cy={size / 2} r={radius}
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={12}
          fill="transparent"
        />
        {/* Progress arc */}
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={radius}
          stroke="url(#scoreGrad)"
          strokeWidth={12}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>

      <Animated.View style={{ alignItems: 'center', opacity: glowAnim }}>
        <Text style={[styles.score, { color: scoreColor }]}>{score}</Text>
        <Text style={[styles.label, { color: textSecondary }]}>MOVEMENT SCORE</Text>
        <Text style={[styles.sublabel, { color: scoreColor }]}>{label}</Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  score: {
    fontSize: 64,
    fontWeight: '800',
    lineHeight: 68,
  },
  label: {
    fontSize: typography.sizes.caption2,
    letterSpacing: 1.5,
    marginTop: 2,
  },
  sublabel: {
    fontSize: typography.sizes.caption1,
    fontWeight: '600',
    marginTop: 4,
  },
});
