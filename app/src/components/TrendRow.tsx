import React from 'react';
import { View, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';

interface TrendRowProps {
  label: string;
  value: string;
  unit: string;
  trend: 'up' | 'down' | 'flat';
  color: string;
}

export const TrendRow: React.FC<TrendRowProps> = ({ label, value, unit, trend, color }) => {
  let iconName: keyof typeof Feather.glyphMap = 'minus';
  if (trend === 'up') iconName = 'chevron-up';
  if (trend === 'down') iconName = 'chevron-down';

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 12 }}>
      <View style={{ 
        width: 32, 
        height: 32, 
        borderRadius: 16, 
        backgroundColor: color + '20', 
        alignItems: 'center', 
        justifyContent: 'center',
        marginRight: 12 
      }}>
        <Feather name={iconName} size={20} color={color} />
      </View>
      <View>
        <Text style={{ fontSize: theme.typography.sizes.footnote, color: theme.colors.text.secondary, marginBottom: 2 }}>
          {label}
        </Text>
        <Text style={{ fontSize: theme.typography.sizes.headline, fontWeight: theme.typography.weights.bold, color: color, textTransform: 'uppercase' }}>
          {value}
          <Text style={{ fontSize: theme.typography.sizes.footnote, fontWeight: theme.typography.weights.semibold }}>{unit}</Text>
        </Text>
      </View>
    </View>
  );
};
