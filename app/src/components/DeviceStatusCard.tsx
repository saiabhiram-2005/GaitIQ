import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';
import { usePulseAnimation } from '../utils/animations';
import { Animated } from 'react-native';

interface DeviceStatusCardProps {
  name: string;
  icon: string;
  connected: boolean;
  battery?: number;
  lastSync?: string;
}

export const DeviceStatusCard: React.FC<DeviceStatusCardProps> = ({
  name,
  icon,
  connected,
  battery,
  lastSync,
}) => {
  const pulseOpacity = usePulseAnimation(0.3, 1.0, 1600);

  const batteryColor =
    battery === undefined
      ? theme.colors.text.tertiary
      : battery > 50
      ? theme.colors.semantic.success
      : battery > 20
      ? theme.colors.semantic.warning
      : theme.colors.semantic.danger;

  const batteryPct = battery ?? 0;

  return (
    <View
      style={[
        styles.card,
        connected
          ? {
              borderColor: theme.colors.semantic.success + '30',
              backgroundColor: theme.colors.semantic.success + '08',
              borderStyle: 'solid',
            }
          : {
              borderColor: theme.colors.line.default,
              backgroundColor: 'transparent',
              borderStyle: 'dashed',
            },
      ]}
    >
      {/* Left: Icon + status dot */}
      <View style={styles.iconSection}>
        <View style={styles.iconCircle}>
          <Feather name={icon as any} size={20} color={connected ? theme.colors.semantic.success : theme.colors.text.tertiary} />
        </View>
        {/* Status dot */}
        <Animated.View
          style={[
            styles.statusDot,
            connected
              ? { backgroundColor: theme.colors.semantic.success }
              : { backgroundColor: theme.colors.brand.primary, opacity: pulseOpacity },
          ]}
        />
      </View>

      {/* Center: Name + status */}
      <View style={styles.centerSection}>
        <Text style={styles.deviceName}>{name}</Text>
        <Text
          style={[
            styles.statusLabel,
            { color: connected ? theme.colors.semantic.success : theme.colors.text.tertiary },
          ]}
        >
          {connected ? 'CONNECTED' : 'SEARCHING'}
        </Text>
        {lastSync && connected && (
          <Text style={styles.syncLabel}>Synced {lastSync}</Text>
        )}
      </View>

      {/* Right: Battery */}
      {battery !== undefined && (
        <View style={styles.batterySection}>
          <Text style={[styles.batteryValue, { color: batteryColor }]}>{battery}%</Text>
          <View style={styles.batteryTrack}>
            <View
              style={[
                styles.batteryFill,
                {
                  width: `${batteryPct}%` as any,
                  backgroundColor: batteryColor,
                },
              ]}
            />
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: theme.space[4],
    marginBottom: theme.space[3],
    gap: theme.space[3],
  },
  iconSection: {
    position: 'relative',
    marginRight: theme.space[1],
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.bg.elevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: theme.colors.bg.surface,
  },
  centerSection: {
    flex: 1,
  },
  deviceName: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.primary,
    marginBottom: 2,
  },
  statusLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.widest,
  },
  syncLabel: {
    fontSize: theme.type.size.micro,
    color: theme.colors.text.tertiary,
    marginTop: 2,
  },
  batterySection: {
    alignItems: 'flex-end',
    gap: 4,
  },
  batteryValue: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  batteryTrack: {
    width: 40,
    height: 4,
    backgroundColor: theme.colors.bg.elevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  batteryFill: {
    height: 4,
    borderRadius: 2,
  },
});
