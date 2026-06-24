import React from 'react';
import { View, Animated } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useProgressAnimation } from '../utils/animations';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface RingProps {
  progress: number;
  color: string;
  radius: number;
  strokeWidth: number;
}

const SingleRing: React.FC<RingProps> = ({ progress, color, radius, strokeWidth }) => {
  const animatedProgress = useProgressAnimation(progress);
  const circumference = 2 * Math.PI * radius;

  const strokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  return (
    <>
      <Circle
        cx="50%"
        cy="50%"
        r={radius}
        stroke={color + '30'}
        strokeWidth={strokeWidth}
        fill="transparent"
      />
      <AnimatedCircle
        cx="50%"
        cy="50%"
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        fill="transparent"
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        transform={`rotate(-90 ${radius + strokeWidth / 2} ${radius + strokeWidth / 2})`}
        origin="50%, 50%"
        rotation="-90"
      />
    </>
  );
};

interface ActivityRingProps {
  rings: RingProps[];
}

export const ActivityRing: React.FC<ActivityRingProps> = ({ rings }) => {
  if (!rings.length) return null;

  // Calculate SVG dimensions based on the largest ring
  const maxRadius = Math.max(...rings.map(r => r.radius));
  const maxStrokeWidth = Math.max(...rings.map(r => r.strokeWidth));
  const size = (maxRadius + maxStrokeWidth / 2) * 2;

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size }}>
      <Svg width={size} height={size}>
        {rings.map((ring, index) => (
          <SingleRing key={index} {...ring} />
        ))}
      </Svg>
    </View>
  );
};
