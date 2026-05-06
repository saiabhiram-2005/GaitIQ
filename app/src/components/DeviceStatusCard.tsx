import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { theme } from '../theme';

interface DeviceStatusCardProps {
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  connected: boolean;
  battery: number;
  lastSync?: string;
}

export const DeviceStatusCard: React.FC<DeviceStatusCardProps> = ({ name, icon, connected, battery, lastSync }) => {
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    if (!connected) {
      opacity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 800 }),
          withTiming(0.2, { duration: 800 })
        ),
        -1,
        true
      );
    } else {
      opacity.value = 1;
    }
  }, [connected, opacity]);

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={24} color={connected ? theme.colors.primary : theme.colors.textSecondary} />
      </View>
      
      <View style={styles.infoContainer}>
        <Text style={styles.name}>{name}</Text>
        <View style={styles.statusRow}>
          <Animated.View style={[styles.statusDot, { backgroundColor: connected ? theme.colors.success : theme.colors.warning }, animatedDotStyle]} />
          <Text style={styles.statusText}>{connected ? 'Connected' : 'Searching...'}</Text>
        </View>
        {lastSync && <Text style={styles.lastSync}>Last sync: {lastSync}</Text>}
      </View>
      
      <View style={styles.batteryContainer}>
        <View style={styles.batteryIcon}>
          <View style={[styles.batteryLevel, { width: `${battery}%`, backgroundColor: battery > 20 ? theme.colors.success : theme.colors.danger }]} />
        </View>
        <Text style={styles.batteryText}>{battery}%</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.s16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.s12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.s16,
  },
  infoContainer: {
    flex: 1,
  },
  name: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.md,
    fontWeight: theme.typography.weights.semibold,
    marginBottom: theme.spacing.s4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: theme.spacing.s4,
  },
  statusText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
  },
  lastSync: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.xs,
    marginTop: 2,
  },
  batteryContainer: {
    alignItems: 'flex-end',
  },
  batteryIcon: {
    width: 30,
    height: 14,
    borderWidth: 1,
    borderColor: theme.colors.textSecondary,
    borderRadius: 3,
    padding: 1,
    marginBottom: theme.spacing.s4,
  },
  batteryLevel: {
    height: '100%',
    borderRadius: 1,
  },
  batteryText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
  },
});
