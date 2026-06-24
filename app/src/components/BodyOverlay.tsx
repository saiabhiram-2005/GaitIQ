import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Easing, Text } from 'react-native';
import Svg, { Line, Circle, G, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { colors } from '../theme';

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface BodyOverlayProps {
  forwardLean: number;
  lateralTilt: number;
  kneeValgus: number;
  cadence: number;
  width?: number;
  height?: number;
}

export const BodyOverlay: React.FC<BodyOverlayProps> = ({
  forwardLean,
  lateralTilt,
  kneeValgus,
  cadence,
  width = 300,
  height = 280,
}) => {
  // Smoothly transition the IMU values
  const animLean = useRef(new Animated.Value(forwardLean)).current;
  const animTilt = useRef(new Animated.Value(lateralTilt)).current;
  const animValgus = useRef(new Animated.Value(kneeValgus)).current;

  // Running animation phase (0 to 1)
  const runPhase = useRef(new Animated.Value(0)).current;
  const cadenceRef = useRef(cadence);

  useEffect(() => {
    cadenceRef.current = cadence;
  }, [cadence]);

  useEffect(() => {
    Animated.spring(animLean, { toValue: forwardLean, useNativeDriver: false, friction: 8 }).start();
    Animated.spring(animTilt, { toValue: lateralTilt, useNativeDriver: false, friction: 8 }).start();
    Animated.spring(animValgus, { toValue: kneeValgus, useNativeDriver: false, friction: 8 }).start();
  }, [forwardLean, lateralTilt, kneeValgus]);

  useEffect(() => {
    let lastTime = Date.now();
    let currentPhase = 0;
    let animationFrame: number;

    const loop = () => {
      const now = Date.now();
      const dt = now - lastTime;
      lastTime = now;

      // if cadence is 0 (standing), slowly return phase to 0
      const currentCadence = cadenceRef.current;
      if (currentCadence > 10) {
        const cyclesPerSec = currentCadence / 120; // 2 steps per cycle
        currentPhase += cyclesPerSec * (dt / 1000);
        currentPhase = currentPhase % 1;
      } else {
        // smoothly approach 0
        currentPhase += (0 - currentPhase) * 0.1;
      }

      runPhase.setValue(currentPhase);
      animationFrame = requestAnimationFrame(loop);
    };
    animationFrame = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(animationFrame);
  }, []);

  // --- KINEMATICS MAPPING ---
  // [0, 0.25, 0.5, 0.75, 1]
  const inputRange = [0, 0.25, 0.5, 0.75, 1];

  const lThighRot = runPhase.interpolate({ inputRange, outputRange: ['30deg', '0deg', '-20deg', '10deg', '30deg'] });
  const lCalfRot  = runPhase.interpolate({ inputRange, outputRange: ['0deg', '10deg', '90deg', '100deg', '0deg'] });
  const rThighRot = runPhase.interpolate({ inputRange, outputRange: ['-20deg', '10deg', '30deg', '0deg', '-20deg'] });
  const rCalfRot  = runPhase.interpolate({ inputRange, outputRange: ['90deg', '100deg', '0deg', '10deg', '90deg'] });

  const lShoulderRot = runPhase.interpolate({ inputRange, outputRange: ['-30deg', '0deg', '30deg', '0deg', '-30deg'] });
  const lElbowRot    = runPhase.interpolate({ inputRange, outputRange: ['-45deg', '-60deg', '-90deg', '-60deg', '-45deg'] });
  const rShoulderRot = runPhase.interpolate({ inputRange, outputRange: ['30deg', '0deg', '-30deg', '0deg', '30deg'] });
  const rElbowRot    = runPhase.interpolate({ inputRange, outputRange: ['-90deg', '-60deg', '-45deg', '-60deg', '-90deg'] });

  // --- LAYOUT ---
  const sideViewX = width * 0.25;
  const frontViewX = width * 0.75;
  const centerY = height * 0.45;
  
  // Capsule styling
  const boneColor = colors.brand.primary;
  const secondaryBoneColor = colors.brand.teal;
  const jointColor = colors.bg.card;

  // Render a thick capsule bone
  const Bone = ({ length, thickness, color = boneColor }: { length: number, thickness: number, color?: string }) => (
    <Line x1={0} y1={0} x2={0} y2={length} stroke={color} strokeWidth={thickness} strokeLinecap="round" />
  );

  const Joint = ({ r }: { r: number }) => (
    <Circle cx={0} cy={0} r={r} fill={jointColor} stroke={boneColor} strokeWidth={2} />
  );

  // --- SIDE VIEW (Sagittal) ---
  const sideTorsoRotate = animLean.interpolate({
    inputRange: [-20, 60],
    outputRange: ['-20deg', '60deg'],
  });

  // --- FRONT VIEW (Coronal) ---
  const frontTorsoRotate = animTilt.interpolate({
    inputRange: [-30, 30],
    outputRange: ['-30deg', '30deg'],
  });

  const valgusLeftX = animValgus.interpolate({
    inputRange: [-15, 0, 15],
    outputRange: [-20, 0, 20] // Moves inward (+) or outward (-) relative to hip
  });
  
  const valgusRightX = animValgus.interpolate({
    inputRange: [-15, 0, 15],
    outputRange: [20, 0, -20]
  });

  const valgusColor = animValgus.interpolate({
    inputRange: [-15, -10, -9.9, -6, 6, 9.9, 10, 15],
    outputRange: [
      colors.semantic.danger, colors.semantic.danger,
      colors.semantic.warning, colors.semantic.warning,
      colors.semantic.warning, colors.semantic.warning,
      colors.semantic.danger, colors.semantic.danger
    ]
  });
  const valgusOpacity = animValgus.interpolate({
    inputRange: [-15, -10, -6, 0, 6, 10, 15],
    outputRange: [0.8, 0.8, 0, 0, 0, 0.8, 0.8],
    extrapolate: 'clamp'
  });

  return (
    <View style={{ width, height, flexDirection: 'row' }}>
      <Svg width={width} height={height}>
        {/* Divide lines */}
        <Line x1={width/2} y1={20} x2={width/2} y2={height - 20} stroke="rgba(255,255,255,0.1)" strokeWidth={1} strokeDasharray="4,4" />

        {/* =========================================================================
            1. SIDE VIEW (Sagittal Plane) - Left Half
            ========================================================================= */}
        <G x={sideViewX} y={centerY}>
          {/* Ground shadow */}
          <Circle cx={0} cy={120} r={35} fill="rgba(0,0,0,0.5)" scaleY={0.2} />

          {/* Right Arm (Background) */}
          <AnimatedG rotation={rShoulderRot}>
            <Bone length={40} thickness={12} color="rgba(255,122,26,0.3)" />
            <Joint r={5} />
            <AnimatedG y={40} rotation={rElbowRot}>
              <Bone length={35} thickness={10} color="rgba(255,122,26,0.3)" />
              <Joint r={4} />
            </AnimatedG>
          </AnimatedG>

          {/* Right Leg (Background) */}
          <AnimatedG rotation={rThighRot}>
            <Bone length={55} thickness={18} color="rgba(255,122,26,0.3)" />
            <Joint r={6} />
            <AnimatedG y={55} rotation={rCalfRot}>
              <Bone length={50} thickness={14} color="rgba(255,122,26,0.3)" />
              <Joint r={5} />
              {/* Foot */}
              <AnimatedG y={50} rotation="-10deg">
                <Line x1={-5} y1={0} x2={15} y2={0} stroke="rgba(255,122,26,0.3)" strokeWidth={10} strokeLinecap="round" />
              </AnimatedG>
            </AnimatedG>
          </AnimatedG>

          {/* Torso & Head */}
          <AnimatedG rotation={sideTorsoRotate}>
            {/* Pelvis/Hip joint */}
            <Joint r={8} />
            {/* Torso capsule */}
            <Line x1={0} y1={0} x2={0} y2={-65} stroke={boneColor} strokeWidth={26} strokeLinecap="round" />
            {/* Chest overlay to make it look like a vest */}
            <Line x1={0} y1={-25} x2={0} y2={-55} stroke={colors.brand.teal} strokeWidth={28} strokeLinecap="round" opacity={0.8} />
            {/* Neck & Head */}
            <Line x1={0} y1={-65} x2={0} y2={-75} stroke={boneColor} strokeWidth={12} />
            <Circle cx={0} cy={-90} r={16} fill={boneColor} />
            {/* Shoulder joint */}
            <Circle cx={0} cy={-60} r={6} fill={jointColor} />
          </AnimatedG>

          {/* Left Leg (Foreground) */}
          <AnimatedG rotation={lThighRot}>
            <Bone length={55} thickness={18} color={boneColor} />
            <Joint r={6} />
            <AnimatedG y={55} rotation={lCalfRot}>
              <Bone length={50} thickness={14} color={boneColor} />
              <Joint r={5} />
              {/* Foot */}
              <AnimatedG y={50} rotation="-10deg">
                <Line x1={-5} y1={0} x2={15} y2={0} stroke={boneColor} strokeWidth={10} strokeLinecap="round" />
              </AnimatedG>
            </AnimatedG>
          </AnimatedG>

          {/* Left Arm (Foreground) */}
          <AnimatedG y={-60} rotation={lShoulderRot}>
            <Bone length={40} thickness={12} color={boneColor} />
            <Joint r={5} />
            <AnimatedG y={40} rotation={lElbowRot}>
              <Bone length={35} thickness={10} color={boneColor} />
              <Joint r={4} />
            </AnimatedG>
          </AnimatedG>
        </G>

        {/* =========================================================================
            2. FRONT VIEW (Coronal Plane) - Right Half
            ========================================================================= */}
        <G x={frontViewX} y={centerY}>
          {/* Ground shadow */}
          <Circle cx={0} cy={120} r={40} fill="rgba(0,0,0,0.5)" scaleY={0.15} />

          {/* Legs (Front View) */}
          <G y={0}>
            {/* Left Leg (Viewer's Left, Anatomical Right) */}
            <AnimatedLine x1={-18} y1={0} x2={Animated.add(-18, valgusRightX)} y2={55} stroke={boneColor} strokeWidth={18} strokeLinecap="round" />
            <AnimatedLine x1={Animated.add(-18, valgusRightX)} y1={55} x2={-20} y2={105} stroke={boneColor} strokeWidth={14} strokeLinecap="round" />
            
            {/* Right Leg (Viewer's Right, Anatomical Left) - THIS is where Knee Valgus glow shows up */}
            <AnimatedLine x1={18} y1={0} x2={Animated.add(18, valgusLeftX)} y2={55} stroke={boneColor} strokeWidth={18} strokeLinecap="round" />
            <AnimatedLine x1={Animated.add(18, valgusLeftX)} y1={55} x2={20} y2={105} stroke={boneColor} strokeWidth={14} strokeLinecap="round" />

            {/* Knees */}
            <AnimatedCircle cx={Animated.add(-18, valgusRightX)} cy={55} r={6} fill={jointColor} stroke={boneColor} strokeWidth={2} />
            <AnimatedCircle cx={Animated.add(18, valgusLeftX)} cy={55} r={6} fill={jointColor} stroke={boneColor} strokeWidth={2} />

            {/* Valgus Glow Effect on Anatomical Left Knee */}
            <AnimatedCircle cx={Animated.add(18, valgusLeftX)} cy={55} r={24} fill={valgusColor} opacity={valgusOpacity} />
            <AnimatedCircle cx={Animated.add(18, valgusLeftX)} cy={55} r={12} fill={valgusColor} opacity={Animated.multiply(valgusOpacity, 1.5)} />
          </G>

          {/* Torso & Head (Front View) */}
          <AnimatedG rotation={frontTorsoRotate}>
            {/* Pelvis */}
            <Line x1={-18} y1={0} x2={18} y2={0} stroke={boneColor} strokeWidth={24} strokeLinecap="round" />
            {/* Torso */}
            <Line x1={0} y1={0} x2={0} y2={-65} stroke={boneColor} strokeWidth={36} strokeLinecap="round" />
            {/* Vest */}
            <Line x1={0} y1={-25} x2={0} y2={-55} stroke={colors.brand.teal} strokeWidth={38} strokeLinecap="round" opacity={0.8} />
            {/* Shoulders */}
            <Line x1={-25} y1={-60} x2={25} y2={-60} stroke={boneColor} strokeWidth={20} strokeLinecap="round" />
            
            {/* Arms (Resting by side for simplicity in front view) */}
            <Line x1={-30} y1={-60} x2={-35} y2={-10} stroke={boneColor} strokeWidth={12} strokeLinecap="round" />
            <Line x1={30} y1={-60} x2={35} y2={-10} stroke={boneColor} strokeWidth={12} strokeLinecap="round" />

            {/* Head */}
            <Line x1={0} y1={-65} x2={0} y2={-75} stroke={boneColor} strokeWidth={12} />
            <Circle cx={0} cy={-90} r={16} fill={boneColor} />
            
            {/* Hip Joints */}
            <Circle cx={-18} cy={0} r={5} fill={jointColor} />
            <Circle cx={18} cy={0} r={5} fill={jointColor} />
          </AnimatedG>
        </G>

        {/* Labels */}
        <Text style={{ position: 'absolute', top: 10, left: sideViewX - 25, color: colors.text.tertiary, fontSize: 10, fontWeight: '700', letterSpacing: 1 }}>SIDE VIEW</Text>
        <Text style={{ position: 'absolute', top: 10, left: frontViewX - 30, color: colors.text.tertiary, fontSize: 10, fontWeight: '700', letterSpacing: 1 }}>FRONT VIEW</Text>
      </Svg>
    </View>
  );
};
