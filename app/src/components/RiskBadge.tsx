import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { theme } from '../theme';
import { usePulseAnimation } from '../utils/animations';

type RiskLevel = 'safe' | 'caution' | 'critical';

interface RiskBadgeProps {
  level: RiskLevel;
}

const RISK_CONFIG: Record<RiskLevel, {
  bg: string;
  border: string;
  text: string;
  label: string;
}> = {
  safe: {
    bg:     theme.colors.semantic.success + '15',
    border: theme.colors.semantic.success + '40',
    text:   theme.colors.semantic.success,
    label:  'OPTIMAL',
  },
  caution: {
    bg:     theme.colors.semantic.warning + '15',
    border: theme.colors.semantic.warning + '40',
    text:   theme.colors.semantic.warning,
    label:  'MONITOR',
  },
  critical: {
    bg:     theme.colors.semantic.danger + '15',
    border: theme.colors.semantic.danger + '40',
    text:   theme.colors.semantic.danger,
    label:  'HIGH RISK',
  },
};

export const RiskBadge: React.FC<RiskBadgeProps> = ({ level }) => {
  const config = RISK_CONFIG[level];
  const pulseOpacity = usePulseAnimation(0.4, 1.0, 1200);

  return (
    <Animated.View
      style={[
        styles.badge,
        {
          backgroundColor: config.bg,
          borderColor: config.border,
          opacity: level === 'critical' ? pulseOpacity : 1,
        },
      ]}
    >
      <Text style={[styles.label, { color: config.text }]}>
        {config.label}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: theme.space[2],
    paddingVertical: theme.space[1],
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.widest,
  },
});
