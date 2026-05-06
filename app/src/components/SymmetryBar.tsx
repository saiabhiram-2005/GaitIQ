import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { theme } from '../theme';

interface SymmetryBarProps {
  leftValue: number;
  rightValue: number;
  label: string;
  unit?: string;
  threshold?: number;
}

export const SymmetryBar: React.FC<SymmetryBarProps> = ({
  leftValue,
  rightValue,
  label,
  unit = 'ms',
  threshold = 15,
}) => {
  const maxVal = Math.max(leftValue, rightValue, 1);
  const leftPct = leftValue / maxVal;
  const rightPct = rightValue / maxVal;

  const asymmetry = Math.abs(leftValue - rightValue) / ((leftValue + rightValue) / 2) * 100;

  const asymColor =
    asymmetry < 5
      ? theme.colors.text.tertiary
      : asymmetry < 15
      ? theme.colors.semantic.warning
      : theme.colors.semantic.danger;

  const leftBarAnim = useRef(new Animated.Value(0)).current;
  const rightBarAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(leftBarAnim, {
        toValue: leftPct,
        duration: 600,
        useNativeDriver: false,
      }),
      Animated.timing(rightBarAnim, {
        toValue: rightPct,
        duration: 600,
        useNativeDriver: false,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [leftPct, rightPct]);

  const leftExceeds = asymmetry > threshold && leftValue > rightValue;
  const rightExceeds = asymmetry > threshold && rightValue > leftValue;

  const leftColor = leftExceeds ? theme.colors.semantic.danger : theme.colors.chart.left;
  const rightColor = rightExceeds ? theme.colors.semantic.danger : theme.colors.chart.right;

  return (
    <View style={styles.container}>
      {/* Label row */}
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.labelRight}>
          <Text style={[styles.asymValue, { color: asymColor }]}>
            {asymmetry.toFixed(1)}%
          </Text>
          <Text style={styles.asymLabel}> ASYM</Text>
        </View>
      </View>

      {/* Bar row */}
      <View style={styles.barRow}>
        {/* Left bar — grows left from center */}
        <View style={styles.leftBarContainer}>
          <Animated.View
            style={[
              styles.leftBar,
              {
                width: leftBarAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
                backgroundColor: leftColor,
                shadowColor: leftExceeds ? leftColor : 'transparent',
                shadowOpacity: leftExceeds ? 0.8 : 0,
                shadowRadius: leftExceeds ? 8 : 0,
                elevation: leftExceeds ? 6 : 0,
              },
            ]}
          />
          <View style={styles.leftLabel}>
            <Text style={[styles.valueText, { color: leftColor }]}>
              {leftValue}
            </Text>
            <Text style={styles.unitText}>{unit}</Text>
          </View>
        </View>

        {/* Center divider */}
        <View style={styles.centerDivider} />

        {/* Right bar — grows right */}
        <View style={styles.rightBarContainer}>
          <View style={styles.rightLabel}>
            <Text style={[styles.valueText, { color: rightColor }]}>
              {rightValue}
            </Text>
            <Text style={styles.unitText}>{unit}</Text>
          </View>
          <Animated.View
            style={[
              styles.rightBar,
              {
                width: rightBarAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
                backgroundColor: rightColor,
                shadowColor: rightExceeds ? rightColor : 'transparent',
                shadowOpacity: rightExceeds ? 0.8 : 0,
                shadowRadius: rightExceeds ? 8 : 0,
                elevation: rightExceeds ? 6 : 0,
              },
            ]}
          />
        </View>
      </View>

      {/* Foot labels */}
      <View style={styles.footLabels}>
        <Text style={[styles.footLabel, { color: theme.colors.chart.left }]}>L</Text>
        <Text style={[styles.footLabel, { color: theme.colors.chart.right }]}>R</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.space[4],
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.space[2],
  },
  label: {
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.secondary,
    letterSpacing: theme.type.tracking.wider,
  },
  labelRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  asymValue: {
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.bold,
  },
  asymLabel: {
    fontSize: theme.type.size.micro,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.wide,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 20,
  },
  leftBarContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  leftBar: {
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  leftLabel: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    minWidth: 50,
    justifyContent: 'flex-end',
  },
  centerDivider: {
    width: 1,
    height: 16,
    backgroundColor: theme.colors.line.emphasis,
    marginHorizontal: 6,
  },
  rightBarContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightBar: {
    height: 6,
    borderRadius: 3,
    marginLeft: 6,
  },
  rightLabel: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    minWidth: 50,
  },
  valueText: {
    fontSize: theme.type.size.xs,
    fontWeight: theme.type.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  unitText: {
    fontSize: theme.type.size.micro,
    color: theme.colors.text.tertiary,
  },
  footLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.space[1],
  },
  footLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.widest,
  },
});
