import React from 'react';
import { View, Text } from 'react-native';
import { theme } from '../theme';

interface MetricPillProps {
  label: string;
  value: string | number;
  unit: string;
  color: string;
}

export const MetricPill: React.FC<MetricPillProps> = ({ label, value, unit, color }) => {
  return (
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: color + '18',
      borderRadius: theme.borderRadius.full,
      paddingHorizontal: 6,
      paddingVertical: 3,
      alignSelf: 'flex-start',
    }}>
      <Text style={{
        fontSize: theme.typography.sizes.caption1,
        color: theme.colors.text.tertiary,
        marginRight: 4,
      }}>
        {label}
      </Text>
      <Text style={{
        fontSize: theme.typography.sizes.caption1,
        fontWeight: theme.typography.weights.bold,
        color: color,
      }}>
        {value}{unit}
      </Text>
    </View>
  );
};
