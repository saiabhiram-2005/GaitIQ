import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { MetricCard } from '../components/MetricCard';
import { RiskBadge } from '../components/RiskBadge';
import { GradientCard } from '../components/GradientCard';
import { SymmetryBar } from '../components/SymmetryBar';
import { LoadingShimmer } from '../components/LoadingShimmer';
import { useSessionStore } from '../store/useSessionStore';

export const DashboardScreen = () => {
  const { fatigueScore, gsiScore, cadence, stanceAsymmetry, alerts } = useSessionStore();
  
  // Risk assessment logic (mock)
  let riskLevel: 'SAFE' | 'CAUTION' | 'HIGH RISK' = 'SAFE';
  if (fatigueScore > 0.85 || gsiScore < 0.85) riskLevel = 'HIGH RISK';
  else if (fatigueScore > 0.7 || gsiScore < 0.9) riskLevel = 'CAUTION';

  const getFatigueColor = (score: number) => {
    if (score > 0.7) return theme.colors.danger;
    if (score > 0.4) return theme.colors.warning;
    return theme.colors.success;
  };

  const getGSIColor = (score: number) => {
    if (score < 0.85) return theme.colors.danger;
    if (score < 0.9) return theme.colors.warning;
    return theme.colors.success;
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Dashboard</Text>
        </View>

        <GradientCard style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View>
              <Text style={styles.athleteName}>Alex Runner</Text>
              <Text style={styles.sessionCount}>Session 4 today</Text>
            </View>
            <RiskBadge level={riskLevel} />
          </View>
        </GradientCard>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.metricsRow}>
          <MetricCard title="Fatigue" value={fatigueScore.toFixed(2)} color={getFatigueColor(fatigueScore)} trend="up" />
          <MetricCard title="GSI Score" value={gsiScore.toFixed(2)} color={getGSIColor(gsiScore)} trend="down" />
          <MetricCard title="Heart Rate" value="142" unit="bpm" icon="heart" color={theme.colors.secondary} />
          <MetricCard title="Cadence" value={cadence} unit="spm" icon="walk" color={theme.colors.primaryDim} />
        </ScrollView>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Foot Pressure Heatmap</Text>
          <View style={styles.heatmapCard}>
            <LoadingShimmer style={StyleSheet.absoluteFillObject} />
            <View style={styles.heatmapOverlay}>
              <Ionicons name="footsteps-outline" size={48} color={theme.colors.textMuted} />
              <Text style={styles.comingSoonText}>FSR Module — Coming Soon</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Live Gait Metrics</Text>
          <View style={styles.gaitCard}>
            <SymmetryBar label="Stance Time" leftValue={250} rightValue={260} unit="ms" />
            <SymmetryBar label="Stride Length" leftValue={1.42} rightValue={1.40} unit="m" />
            <SymmetryBar label="Swing Time" leftValue={400} rightValue={410} unit="ms" />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Alerts</Text>
          {alerts.slice(0, 5).map(alert => (
            <View key={alert.id} style={[styles.alertCard, { borderLeftColor: theme.colors[alert.severity === 'danger' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'success'] }]}>
              <View style={styles.alertIcon}>
                <Ionicons name="warning" size={20} color={theme.colors[alert.severity === 'danger' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'success']} />
              </View>
              <View style={styles.alertContent}>
                <Text style={styles.alertType}>{alert.type}</Text>
                <Text style={styles.alertDesc}>{alert.description}</Text>
              </View>
              <Text style={styles.alertTime}>{alert.timeAgo}</Text>
            </View>
          ))}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    padding: theme.spacing.s16,
  },
  header: {
    marginBottom: theme.spacing.s24,
  },
  headerTitle: {
    fontSize: theme.typography.sizes.xxxl,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  statusCard: {
    marginBottom: theme.spacing.s24,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  athleteName: {
    fontSize: theme.typography.sizes.xl,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  sessionCount: {
    fontSize: theme.typography.sizes.sm,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing.s4,
  },
  metricsRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.s32,
  },
  section: {
    marginBottom: theme.spacing.s32,
  },
  sectionTitle: {
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.s16,
  },
  heatmapCard: {
    height: 200,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heatmapOverlay: {
    alignItems: 'center',
  },
  comingSoonText: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.s8,
    fontWeight: theme.typography.weights.medium,
  },
  gaitCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.s16,
  },
  alertCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.s16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.s12,
    borderLeftWidth: 4,
  },
  alertIcon: {
    marginRight: theme.spacing.s12,
  },
  alertContent: {
    flex: 1,
  },
  alertType: {
    color: theme.colors.textPrimary,
    fontWeight: theme.typography.weights.semibold,
    fontSize: theme.typography.sizes.sm,
  },
  alertDesc: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    marginTop: 2,
  },
  alertTime: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.sizes.xs,
  },
});
