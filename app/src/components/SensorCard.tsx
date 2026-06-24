import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { GlassCard } from './GlassCard';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';

interface SensorCardProps {
  name: string;
  subtitle: string;
  icon: keyof typeof Feather.glyphMap;
  status: 'connected' | 'scanning' | 'disconnected';
  rssi?: number;
}

const SignalBars = ({ rssi }: { rssi?: number }) => {
  const strength = rssi ? Math.max(0, Math.min(4, Math.round((rssi + 90) / 15))) : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {[1, 2, 3, 4].map(bar => (
        <View
          key={bar}
          style={{
            width: 4,
            height: 4 + bar * 3,
            borderRadius: 2,
            backgroundColor: bar <= strength ? colors.semantic.success : 'rgba(255,255,255,0.15)',
          }}
        />
      ))}
    </View>
  );
};

export const SensorCard = ({ name, subtitle, icon, status, rssi }: SensorCardProps) => {
  const { textPrimary, textSecondary } = useTheme();
  const pulseAnim = useRef(new Animated.Value(0.4)).current;
  const ringScale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (status === 'scanning') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
          Animated.timing(pulseAnim, { toValue: 0.4, duration: 800, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
        ])
      );
      const ringLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(ringScale, { toValue: 1.4, duration: 1200, useNativeDriver: true }),
          Animated.timing(ringScale, { toValue: 0.6, duration: 0, useNativeDriver: true }),
        ])
      );
      loop.start();
      ringLoop.start();
      return () => { loop.stop(); ringLoop.stop(); };
    } else {
      pulseAnim.setValue(1);
    }
  }, [status]);

  const statusColor =
    status === 'connected' ? colors.semantic.success :
    status === 'scanning' ? colors.brand.primary :
    colors.semantic.danger;

  const statusLabel =
    status === 'connected' ? 'Connected' :
    status === 'scanning' ? 'Scanning…' :
    'Disconnected';

  return (
    <GlassCard
      style={{ width: '100%' }}
      padding={16}
      glowColor={status === 'connected' ? colors.semantic.success : undefined}
    >
      <View style={styles.row}>
        <View style={styles.iconWrapper}>
          {status === 'scanning' && (
            <Animated.View style={[
              styles.scanRing,
              { transform: [{ scale: ringScale }], borderColor: statusColor }
            ]} />
          )}
          <View style={[styles.iconCircle, { backgroundColor: statusColor + '20' }]}>
            <Feather name={icon} size={20} color={statusColor} />
          </View>
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.name, { color: textPrimary }]}>{name}</Text>
          <Text style={[styles.subtitle, { color: textSecondary }]}>{subtitle}</Text>
        </View>

        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Animated.View style={[
              styles.dot,
              { backgroundColor: statusColor, opacity: status === 'scanning' ? pulseAnim : 1 }
            ]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
          {status === 'connected' && <SignalBars rssi={rssi} />}
        </View>
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  iconWrapper: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scanRing: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: typography.sizes.subhead,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: typography.sizes.caption1,
    marginTop: 2,
  },
  statusText: {
    fontSize: typography.sizes.caption1,
    fontWeight: '600',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});
