import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { GlassCard } from './GlassCard';
import { SparkLine } from './SparkLine';
import { colors, typography } from '../theme';
import { useTheme } from '../theme/ThemeContext';

interface MetricCardProps {
  label: string;
  value: string | number;
  unit?: string;
  trend?: 'up' | 'down' | 'flat';
  trendGood?: 'up' | 'down';  // which direction means "good"
  color?: string;
  sparkData?: number[];
  style?: ViewStyle;
  subtitle?: string;
}

export const MetricCard = ({
  label,
  value,
  unit,
  trend,
  trendGood = 'up',
  color,
  sparkData,
  style,
  subtitle,
}: MetricCardProps) => {
  const { textPrimary, textSecondary, textTertiary } = useTheme();
  const metricColor = color ?? colors.brand.primary;
  const mountAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(mountAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, []);

  const trendIcon =
    trend === 'up' ? 'trending-up' :
    trend === 'down' ? 'trending-down' :
    'minus';

  const trendColor =
    trend === 'flat' ? colors.text.tertiary :
    (trend === trendGood) ? colors.semantic.success :
    colors.semantic.danger;

  return (
    <Animated.View style={{ opacity: mountAnim, transform: [{ translateY: mountAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <GlassCard style={style} padding={16} glowColor={metricColor + '00'}>
        <View style={styles.header}>
          <Text style={[styles.label, { color: textTertiary }]}>{label.toUpperCase()}</Text>
          {trend && <Feather name={trendIcon} size={13} color={trendColor} />}
        </View>

        <View style={styles.valueRow}>
          <Text style={[styles.value, { color: metricColor }]}>{value}</Text>
          {unit && <Text style={[styles.unit, { color: textSecondary }]}>{unit}</Text>}
        </View>

        {subtitle && <Text style={[styles.subtitle, { color: textSecondary }]}>{subtitle}</Text>}

        {sparkData && (
          <View style={{ marginTop: 8 }}>
            <SparkLine
              data={sparkData}
              color={metricColor}
              width={100}
              height={28}
              filled
            />
          </View>
        )}
      </GlassCard>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: typography.sizes.caption2,
    fontWeight: '600',
    letterSpacing: 1,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  value: {
    fontSize: typography.sizes.title1,
    fontWeight: '800',
  },
  unit: {
    fontSize: typography.sizes.footnote,
    fontWeight: '500',
    marginLeft: 4,
  },
  subtitle: {
    fontSize: typography.sizes.caption1,
    marginTop: 4,
  },
});
