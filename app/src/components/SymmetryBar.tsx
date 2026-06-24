import React from 'react';
import { View, Text, Dimensions, Animated } from 'react-native';
import { theme } from '../theme';
import { useProgressAnimation } from '../utils/animations';

interface SymmetryBarProps {
  leftVal: number;
  rightVal: number;
  label: string;
  unit: string;
  maxVal: number;
  color?: string; // Optional default color, overrides to danger if diff > 15%
}

export const SymmetryBar: React.FC<SymmetryBarProps> = ({ leftVal, rightVal, label, unit, maxVal, color }) => {
  const { width } = Dimensions.get('window');
  
  const diff = Math.abs(leftVal - rightVal);
  const avg = (leftVal + rightVal) / 2;
  const diffPct = avg === 0 ? 0 : (diff / avg) * 100;
  
  const isDanger = diffPct > 15;
  const activeColor = isDanger ? theme.colors.semantic.danger : (color || theme.colors.text.primary);
  
  const leftColor = isDanger ? theme.colors.semantic.danger : theme.colors.chart.left;
  const rightColor = isDanger ? theme.colors.semantic.danger : theme.colors.chart.right;

  // Max width for each bar half (excluding padding/center divider)
  const barMaxWidth = (width - 64) / 2;
  
  const leftPct = maxVal === 0 ? 0 : Math.min(1, leftVal / maxVal);
  const rightPct = maxVal === 0 ? 0 : Math.min(1, rightVal / maxVal);

  const leftAnimatedPct = useProgressAnimation(leftPct);
  const rightAnimatedPct = useProgressAnimation(rightPct);

  const leftWidth = leftAnimatedPct.interpolate({
    inputRange: [0, 1],
    outputRange: [0, barMaxWidth]
  });

  const rightWidth = rightAnimatedPct.interpolate({
    inputRange: [0, 1],
    outputRange: [0, barMaxWidth]
  });

  return (
    <View style={{ marginVertical: 8, width: '100%' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ fontSize: theme.typography.sizes.footnote, color: theme.colors.text.secondary }}>
          {label}
        </Text>
        <Text style={{ fontSize: theme.typography.sizes.footnote, color: activeColor, fontWeight: theme.typography.weights.bold }}>
          {diffPct.toFixed(1)}% {diffPct > 0 ? (leftVal > rightVal ? 'L' : 'R') : ''}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 20 }}>
        {/* Left Side */}
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.tertiary, marginRight: 6 }}>
            {leftVal}{unit}
          </Text>
          <View style={{ height: 6, backgroundColor: theme.colors.bg.elevated, width: barMaxWidth, borderRadius: 3, overflow: 'hidden', justifyContent: 'center', alignItems: 'flex-end' }}>
            <Animated.View style={{ height: 6, width: leftWidth, backgroundColor: leftColor, borderTopLeftRadius: 3, borderBottomLeftRadius: 3 }} />
          </View>
        </View>

        {/* Center Divider */}
        <View style={{ width: 1, height: 20, backgroundColor: theme.colors.bg.separator, marginHorizontal: 2 }} />

        {/* Right Side */}
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center' }}>
          <View style={{ height: 6, backgroundColor: theme.colors.bg.elevated, width: barMaxWidth, borderRadius: 3, overflow: 'hidden', justifyContent: 'center', alignItems: 'flex-start' }}>
            <Animated.View style={{ height: 6, width: rightWidth, backgroundColor: rightColor, borderTopRightRadius: 3, borderBottomRightRadius: 3 }} />
          </View>
          <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.tertiary, marginLeft: 6 }}>
            {rightVal}{unit}
          </Text>
        </View>
      </View>
    </View>
  );
};
