import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { theme } from '../theme';
import { useSlideIn } from '../utils/animations';

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  trend?: 'up' | 'down' | 'neutral';
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg';
  index?: number;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit,
  subtitle,
  trend,
  accentColor = theme.colors.brand.primary,
  size = 'md',
  index = 0,
}) => {
  const slideStyle = useSlideIn('bottom', index * 50);

  const valueSize = size === 'sm'
    ? theme.type.size.xxl
    : size === 'lg'
    ? theme.type.size.xxxl
    : theme.type.size.xxl;

  const trendColor =
    trend === 'up'
      ? theme.colors.semantic.success
      : trend === 'down'
      ? theme.colors.semantic.danger
      : theme.colors.text.tertiary;

  const trendArrow = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '–';

  return (
    <Animated.View style={[styles.card, { borderColor: accentColor + '20' }, slideStyle]}>
      {/* Accent top line */}
      <View style={[styles.accentLine, { backgroundColor: accentColor }]} />

      {/* Top row */}
      <View style={styles.topRow}>
        <Text style={styles.title}>{title}</Text>
        {trend && (
          <Text style={[styles.trend, { color: trendColor }]}>{trendArrow}</Text>
        )}
      </View>

      {/* Value row */}
      <View style={styles.valueRow}>
        <Text style={[styles.value, { fontSize: valueSize, color: accentColor }]}>
          {typeof value === 'number'
            ? value < 1 && value > 0
              ? value.toFixed(2)
              : value.toString()
            : value}
        </Text>
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>

      {/* Subtitle */}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.bg.surface,
    borderWidth: 1,
    borderRadius: 12,
    padding: theme.space[4],
    minWidth: 120,
    overflow: 'hidden',
    ...theme.shadow.md,
  },
  accentLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.space[2],
    marginTop: theme.space[1],
  },
  title: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
  },
  trend: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.bold,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  value: {
    fontWeight: theme.type.weight.black,
    lineHeight: undefined,
  },
  unit: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.medium,
    color: theme.colors.text.secondary,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
    marginTop: theme.space[1],
    letterSpacing: theme.type.tracking.wide,
  },
});
