import React from 'react';
import Svg, { Polyline, Polygon, Circle, G } from 'react-native-svg';
import { theme } from '../theme';
import { usePulseAnimation } from '../utils/animations';
import { Animated } from 'react-native';

interface SparkLineProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
  showArea?: boolean;
  showDot?: boolean;
}

function normalize(data: number[], height: number): { x: number; y: number }[] {
  if (data.length === 0) return [];
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const step = data.length > 1 ? 100 / (data.length - 1) : 50;

  return data.map((v, i) => ({
    x: i * step,
    y: height - ((v - min) / range) * (height - 8) - 4,
  }));
}

export const SparkLine: React.FC<SparkLineProps> = ({
  data,
  color = theme.colors.brand.primary,
  width = 80,
  height = 32,
  showArea = false,
  showDot = false,
}) => {
  const pulseOpacity = usePulseAnimation(0.4, 1.0, 900);
  const points = normalize(data, height);
  if (points.length === 0) return null;

  const polylinePoints = points.map(p => `${(p.x / 100) * width},${p.y}`).join(' ');

  const polygonPoints = showArea
    ? `0,${height} ${polylinePoints} ${width},${height}`
    : '';

  const lastPoint = points[points.length - 1];
  const lastX = (lastPoint.x / 100) * width;
  const lastY = lastPoint.y;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <G>
        {showArea && (
          <Polygon
            points={polygonPoints}
            fill={color + '20'}
            stroke="none"
          />
        )}
        <Polyline
          points={polylinePoints}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {showDot && (
          <Circle
            cx={lastX}
            cy={lastY}
            r={3}
            fill={color}
          />
        )}
      </G>
    </Svg>
  );
};
