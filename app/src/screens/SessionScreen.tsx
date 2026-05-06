import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Svg, Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { theme } from '../theme';
import { useSessionStore } from '../store/useSessionStore';
import { SparkLine } from '../components/SparkLine';

export const SessionScreen = () => {
  const { activeSession, startSession, stopSession, fatigueScore, gsiScore, cadence, strideHistory } = useSessionStore();
  const [timer, setTimer] = useState(0);
  
  const pulseAnim = useSharedValue(1);

  useEffect(() => {
    if (activeSession) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(0.4, { duration: 800 }),
          withTiming(1, { duration: 800 })
        ),
        -1,
        true
      );
      
      const interval = setInterval(() => {
        setTimer(prev => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      pulseAnim.value = 1;
    }
  }, [activeSession, pulseAnim]);

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: pulseAnim.value,
  }));
  
  const animatedBorderStyle = useAnimatedStyle(() => ({
    borderColor: activeSession ? theme.colors.danger : theme.colors.primary,
    borderWidth: activeSession ? withRepeat(withSequence(withTiming(4, {duration: 1000}), withTiming(2, {duration: 1000})), -1, true) : 2,
  }));

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getFatigueColor = (score: number) => {
    if (score > 0.85) return theme.colors.danger;
    if (score > 0.7) return theme.colors.warning;
    return theme.colors.primary;
  };
  
  const getFatigueStatus = (score: number) => {
    if (score > 0.85) return 'HIGH RISK — SLOW DOWN';
    if (score > 0.7) return 'MONITOR';
    return 'OPTIMAL';
  };

  const fatigueColor = getFatigueColor(fatigueScore);

  return (
    <SafeAreaView style={styles.container}>
      
      {/* Top Session Timer */}
      <View style={styles.timerContainer}>
        <Animated.View style={[styles.recordingDot, animatedDotStyle]} />
        <Text style={styles.timerText}>{formatTime(timer)}</Text>
      </View>

      {/* Center Fatigue Gauge */}
      <View style={styles.gaugeContainer}>
        <Svg width="240" height="240" viewBox="0 0 240 240">
          <Circle cx="120" cy="120" r="110" stroke={theme.colors.border} strokeWidth="15" fill="none" />
          <Circle 
            cx="120" cy="120" r="110" 
            stroke={fatigueColor} 
            strokeWidth="15" 
            fill="none" 
            strokeDasharray={`${fatigueScore * 690} 690`} 
            strokeLinecap="round" 
            transform="rotate(-90 120 120)" 
          />
        </Svg>
        <View style={styles.gaugeContent}>
          <Text style={[styles.gaugeScore, { color: fatigueColor }]}>{fatigueScore.toFixed(2)}</Text>
          <Text style={styles.gaugeLabel}>Fatigue</Text>
          <Text style={[styles.gaugeStatus, { color: fatigueColor }]}>{getFatigueStatus(fatigueScore)}</Text>
        </View>
      </View>

      {/* Live Metric Tiles */}
      <View style={styles.metricsRow}>
        <View style={styles.metricTile}>
          <Text style={styles.tileLabel}>Cadence</Text>
          <Text style={styles.tileValue}>{cadence}</Text>
          <SparkLine data={strideHistory.slice(0, 30).map(s => s.strideNumber)} color={theme.colors.primary} width={80} height={20} />
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.tileLabel}>GSI</Text>
          <Text style={styles.tileValue}>{gsiScore.toFixed(2)}</Text>
          <SparkLine data={strideHistory.slice(0, 30).map(s => 100 - s.asymmetry)} color={theme.colors.success} width={80} height={20} />
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.tileLabel}>Asymmetry</Text>
          <Text style={styles.tileValue}>{strideHistory[0]?.asymmetry ?? 0}%</Text>
          <SparkLine data={strideHistory.slice(0, 30).map(s => s.asymmetry)} color={theme.colors.warning} width={80} height={20} />
        </View>
      </View>

      {/* Live Stride Feed */}
      <View style={styles.feedContainer}>
        <Text style={styles.feedTitle}>Live Stride Feed</Text>
        <View style={styles.feedHeader}>
          <Text style={styles.feedCol}>#</Text>
          <Text style={styles.feedCol}>L Stance</Text>
          <Text style={styles.feedCol}>R Stance</Text>
          <Text style={styles.feedCol}>Asym %</Text>
        </View>
        <ScrollView style={styles.feedScroll}>
          {strideHistory.map((stride) => {
            const isImbalanced = stride.asymmetry > 15;
            return (
              <View key={stride.id} style={[styles.feedRow, isImbalanced && styles.feedRowImbalanced]}>
                <Text style={styles.feedCell}>{stride.strideNumber}</Text>
                <Text style={styles.feedCell}>{stride.leftStance}ms</Text>
                <Text style={styles.feedCell}>{stride.rightStance}ms</Text>
                <Text style={[styles.feedCell, isImbalanced && styles.feedCellDanger]}>{stride.asymmetry}%</Text>
              </View>
            );
          })}
        </ScrollView>
      </View>

      {/* Floating Action Button */}
      <Animated.View style={[styles.fabContainer, animatedBorderStyle]}>
        <TouchableOpacity 
          style={[styles.fab, { backgroundColor: activeSession ? theme.colors.danger : theme.colors.primary }]} 
          onPress={() => activeSession ? stopSession() : startSession()}
        >
          <Text style={styles.fabText}>{activeSession ? 'STOP' : 'START'}</Text>
        </TouchableOpacity>
      </Animated.View>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  timerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingVertical: theme.spacing.s24,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.colors.success,
    marginRight: theme.spacing.s12,
  },
  timerText: {
    fontSize: theme.typography.sizes.display,
    fontFamily: 'Courier', // monospaced like
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  gaugeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: theme.spacing.s16,
  },
  gaugeContent: {
    position: 'absolute',
    alignItems: 'center',
  },
  gaugeScore: {
    fontSize: theme.typography.sizes.display,
    fontWeight: theme.typography.weights.black,
  },
  gaugeLabel: {
    fontSize: theme.typography.sizes.md,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.s4,
  },
  gaugeStatus: {
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.bold,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.s16,
    marginBottom: theme.spacing.s24,
  },
  metricTile: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.s12,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: theme.spacing.s4,
  },
  tileLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
    marginBottom: theme.spacing.s4,
  },
  tileValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.xl,
    fontWeight: theme.typography.weights.bold,
    marginBottom: theme.spacing.s8,
  },
  feedContainer: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing.s16,
  },
  feedTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.semibold,
    marginBottom: theme.spacing.s12,
  },
  feedHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingBottom: theme.spacing.s8,
    marginBottom: theme.spacing.s8,
  },
  feedCol: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    textAlign: 'center',
  },
  feedScroll: {
    flex: 1,
  },
  feedRow: {
    flexDirection: 'row',
    paddingVertical: theme.spacing.s8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border + '80',
  },
  feedRowImbalanced: {
    backgroundColor: theme.colors.warning + '20',
  },
  feedCell: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.sm,
    textAlign: 'center',
  },
  feedCellDanger: {
    color: theme.colors.warning,
    fontWeight: theme.typography.weights.bold,
  },
  fabContainer: {
    position: 'absolute',
    bottom: theme.spacing.s24,
    right: theme.spacing.s24,
    borderRadius: 35,
    padding: 4, // border width
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fabText: {
    color: theme.colors.background,
    fontWeight: theme.typography.weights.bold,
    fontSize: theme.typography.sizes.sm,
  },
});
