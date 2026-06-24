import React from 'react';
import { View, Animated } from 'react-native';
import Svg, { Polyline, Polygon, Circle } from 'react-native-svg';
import { usePulse } from '../utils/animations';

interface SparkLineProps {
  data: number[];
  color: string;
  width: number;
  height: number;
  filled?: boolean;
  lastDot?: boolean;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export const SparkLine: React.FC<SparkLineProps> = ({ data, color, width, height, filled = false, lastDot = false }) => {
  const pulseAnim = usePulse(0.4, 1, 1500);

  if (!data || data.length === 0) {
    return <View style={{ width, height }} />;
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((val, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  const lastVal = data[data.length - 1];
  const lastX = width;
  const lastY = height - ((lastVal - min) / range) * height;

  const polygonPoints = `${0},${height} ${points} ${width},${height}`;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {filled && (
          <Polygon
            points={polygonPoints}
            fill={color + '25'}
          />
        )}
        <Polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
        />
        {lastDot && (
          <AnimatedCircle
            cx={lastX}
            cy={lastY}
            r={3}
            fill={color}
            opacity={pulseAnim}
          />
        )}
      </Svg>
    </View>
  );
};
