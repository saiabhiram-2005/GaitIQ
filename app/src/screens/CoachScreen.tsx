import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { theme } from '../theme';
import { mockAthletes, Athlete } from '../data/mockData';

export const CoachScreen = () => {
  const [filter, setFilter] = useState<'All' | 'Optimal' | 'Monitor' | 'Alert'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const dotOpacity = useSharedValue(1);

  useEffect(() => {
    dotOpacity.value = withRepeat(
      withSequence(
        withTiming(0.2, { duration: 800 }),
        withTiming(1, { duration: 800 })
      ),
      -1,
      true
    );
  }, [dotOpacity]);

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
  }));

  const filteredAthletes = mockAthletes.filter(a => {
    if (filter === 'All') return true;
    if (filter === 'Optimal') return a.riskLevel === 'SAFE';
    if (filter === 'Monitor') return a.riskLevel === 'CAUTION';
    if (filter === 'Alert') return a.riskLevel === 'HIGH RISK';
    return true;
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Text style={styles.headerTitle}>LIVE MONITORING</Text>
          <Animated.View style={[styles.liveDot, animatedDotStyle]} />
        </View>
        <Ionicons name="filter" size={24} color={theme.colors.textPrimary} />
      </View>

      <View style={styles.filterRow}>
        {['All', 'Optimal', 'Monitor', 'Alert'].map(f => (
          <TouchableOpacity 
            key={f} 
            style={[styles.filterChip, filter === f && styles.filterChipActive]}
            onPress={() => setFilter(f as any)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {filteredAthletes.map(athlete => (
          <AthleteCard 
            key={athlete.id} 
            athlete={athlete} 
            isExpanded={expandedId === athlete.id}
            onToggle={() => setExpandedId(expandedId === athlete.id ? null : athlete.id)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const AthleteCard = ({ athlete, isExpanded, onToggle }: { athlete: Athlete, isExpanded: boolean, onToggle: () => void }) => {
  const isAlert = athlete.riskLevel === 'HIGH RISK';
  
  const pulseAnim = useSharedValue(1);

  useEffect(() => {
    if (isAlert) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.02, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
    } else {
      pulseAnim.value = 1;
    }
  }, [isAlert, pulseAnim]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
    borderColor: isAlert ? theme.colors.danger : theme.colors.border,
    borderWidth: isAlert ? 2 : 1,
  }));

  const getStatusColor = () => {
    switch(athlete.riskLevel) {
      case 'SAFE': return theme.colors.success;
      case 'CAUTION': return theme.colors.warning;
      case 'HIGH RISK': return theme.colors.danger;
      default: return theme.colors.textPrimary;
    }
  };

  return (
    <Animated.View style={[styles.cardContainer, animatedStyle]}>
      <TouchableOpacity activeOpacity={0.8} onPress={onToggle} style={styles.cardHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{athlete.name.charAt(0)}</Text>
        </View>
        <View style={styles.athleteInfo}>
          <Text style={styles.athleteName}>{athlete.name}</Text>
          <Text style={styles.athleteMeta}>{athlete.sessionDuration} • {athlete.team}</Text>
        </View>
        <View style={styles.statusBadge}>
          <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
          <Text style={[styles.statusText, { color: getStatusColor() }]}>{athlete.riskLevel}</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.metricsRow}>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>Fatigue</Text>
          <Text style={[styles.metricValue, { color: getStatusColor() }]}>{athlete.fatigueScore.toFixed(2)}</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={styles.metricLabel}>GSI</Text>
          <Text style={styles.metricValue}>{athlete.gsiScore.toFixed(2)}</Text>
        </View>
      </View>

      {isExpanded && (
        <View style={styles.expandedContent}>
          <View style={styles.divider} />
          <Text style={styles.expandedTitle}>Last 10 Strides Summary</Text>
          <View style={styles.miniStatsRow}>
            <Text style={styles.miniStat}>Avg Cadence: 162</Text>
            <Text style={styles.miniStat}>Asymmetry: 12%</Text>
          </View>
          <TouchableOpacity style={styles.messageButton}>
            <Ionicons name="chatbubble" size={16} color={theme.colors.background} />
            <Text style={styles.messageButtonText}>Message Athlete</Text>
          </TouchableOpacity>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.s16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: theme.typography.sizes.xl,
    fontWeight: theme.typography.weights.black,
    color: theme.colors.textPrimary,
    marginRight: theme.spacing.s8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.danger,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.s16,
    marginBottom: theme.spacing.s16,
  },
  filterChip: {
    paddingHorizontal: theme.spacing.s16,
    paddingVertical: theme.spacing.s8,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surfaceElevated,
    marginRight: theme.spacing.s8,
  },
  filterChipActive: {
    backgroundColor: theme.colors.primary,
  },
  filterText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.medium,
  },
  filterTextActive: {
    color: theme.colors.background,
    fontWeight: theme.typography.weights.bold,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.s16,
    paddingBottom: theme.spacing.s32,
  },
  cardContainer: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.s16,
    marginBottom: theme.spacing.s16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.s16,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing.s12,
  },
  avatarText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.bold,
  },
  athleteInfo: {
    flex: 1,
  },
  athleteName: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.bold,
  },
  athleteMeta: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.s8,
    paddingVertical: theme.spacing.s4,
    borderRadius: theme.borderRadius.sm,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: theme.spacing.s4,
  },
  statusText: {
    fontSize: theme.typography.sizes.xs,
    fontWeight: theme.typography.weights.bold,
  },
  metricsRow: {
    flexDirection: 'row',
  },
  metricItem: {
    marginRight: theme.spacing.s32,
  },
  metricLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
  },
  metricValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.xl,
    fontWeight: theme.typography.weights.bold,
    marginTop: 2,
  },
  expandedContent: {
    marginTop: theme.spacing.s16,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginBottom: theme.spacing.s16,
  },
  expandedTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.semibold,
    marginBottom: theme.spacing.s8,
  },
  miniStatsRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.s16,
  },
  miniStat: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    marginRight: theme.spacing.s16,
  },
  messageButton: {
    flexDirection: 'row',
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.s12,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageButtonText: {
    color: theme.colors.background,
    fontWeight: theme.typography.weights.bold,
    marginLeft: theme.spacing.s8,
  },
});
