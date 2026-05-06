import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { theme } from '../theme';

interface SparkLineProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}

export const SparkLine: React.FC<SparkLineProps> = ({ 
  data, 
  color = theme.colors.primary, 
  width = 60, 
  height = 20 
}) => {
  if (!data || data.length === 0) return <View style={{ width, height }} />;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1; // Prevent division by zero

  const points = data.map((val, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  return (
    <View style={{ width, height }}>
      <Svg width="100%" height="100%">
        <Polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="2"
        />
      </Svg>
    </View>
  );
};
