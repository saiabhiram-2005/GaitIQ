import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../theme';

interface SymmetryBarProps {
  label: string;
  leftValue: number;
  rightValue: number;
  unit?: string;
}

export const SymmetryBar: React.FC<SymmetryBarProps> = ({ label, leftValue, rightValue, unit = '' }) => {
  const total = leftValue + rightValue;
  const leftPercent = total > 0 ? (leftValue / total) * 100 : 50;
  const rightPercent = total > 0 ? (rightValue / total) * 100 : 50;
  
  // Asymmetry threshold > 15%
  const leftRatio = rightValue > 0 ? leftValue / rightValue : 1;
  const rightRatio = leftValue > 0 ? rightValue / leftValue : 1;
  const isLeftImbalanced = leftRatio > 1.15;
  const isRightImbalanced = rightRatio > 1.15;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.values}>
          {Math.round(leftValue)}{unit} vs {Math.round(rightValue)}{unit}
        </Text>
      </View>
      <View style={styles.barContainer}>
        <View style={[
          styles.leftBar, 
          { width: `${leftPercent}%`, backgroundColor: isLeftImbalanced ? theme.colors.danger : theme.colors.primary }
        ]} />
        <View style={[
          styles.rightBar, 
          { width: `${rightPercent}%`, backgroundColor: isRightImbalanced ? theme.colors.danger : theme.colors.secondary }
        ]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: theme.spacing.s8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.s4,
  },
  label: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.sm,
  },
  values: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
  },
  barContainer: {
    height: 8,
    flexDirection: 'row',
    borderRadius: theme.borderRadius.full,
    overflow: 'hidden',
    backgroundColor: theme.colors.surfaceElevated,
  },
  leftBar: {
    height: '100%',
  },
  rightBar: {
    height: '100%',
  },
});
