import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Ellipse, Path, Line } from 'react-native-svg';
import { theme } from '../theme';
import { useSessionStore } from '../store/useSessionStore';
import { MetricCard } from '../components/MetricCard';
import { RiskBadge } from '../components/RiskBadge';
import { GlowCard } from '../components/GlowCard';
import { SymmetryBar } from '../components/SymmetryBar';
import { SectionHeader } from '../components/SectionHeader';
import { mockStrides } from '../data/mockData';

function getRiskLevel(fatigue: number): 'safe' | 'caution' | 'critical' {
  if (fatigue < 0.4) return 'safe';
  if (fatigue < 0.7) return 'caution';
  return 'critical';
}

function getFatigueColor(fatigue: number): string {
  if (fatigue < 0.4) return theme.colors.semantic.success;
  if (fatigue < 0.7) return theme.colors.semantic.warning;
  return theme.colors.semantic.danger;
}

function getAsymColor(asym: number): string {
  if (asym < 5) return theme.colors.semantic.success;
  if (asym < 15) return theme.colors.semantic.warning;
  return theme.colors.semantic.danger;
}

// Simplified foot pressure SVG
const FootPressureViz: React.FC = () => {
  const zones = [
    // Left foot zones
    { cx: 90, cy: 80, rx: 18, ry: 14, color: theme.colors.chart.left + 'CC', label: 'Heel L' },
    { cx: 90, cy: 130, rx: 14, ry: 18, color: theme.colors.brand.tertiary + 'AA' },
    { cx: 90, cy: 175, rx: 20, ry: 12, color: theme.colors.chart.left + '88' },
    { cx: 90, cy: 210, rx: 16, ry: 8, color: theme.colors.chart.left + '55' },
    // Right foot zones
    { cx: 210, cy: 80, rx: 18, ry: 14, color: theme.colors.chart.right + 'CC', label: 'Heel R' },
    { cx: 210, cy: 130, rx: 14, ry: 18, color: theme.colors.brand.tertiary + 'AA' },
    { cx: 210, cy: 175, rx: 20, ry: 12, color: theme.colors.chart.right + '88' },
    { cx: 210, cy: 210, rx: 16, ry: 8, color: theme.colors.chart.right + '55' },
  ];

  return (
    <Svg width="300" height="240" viewBox="0 0 300 240">
      {/* Left foot outline */}
      <Path
        d="M70,220 Q60,200 62,160 Q60,120 65,90 Q68,60 80,50 Q95,42 105,55 Q115,65 112,100 Q118,140 115,170 Q112,200 108,220 Z"
        fill={theme.colors.bg.elevated}
        stroke={theme.colors.line.emphasis}
        strokeWidth={1.5}
      />
      {/* Right foot outline */}
      <Path
        d="M188,220 Q185,200 187,170 Q184,140 190,100 Q187,65 197,55 Q207,42 222,50 Q234,60 237,90 Q242,120 238,160 Q240,200 230,220 Z"
        fill={theme.colors.bg.elevated}
        stroke={theme.colors.line.emphasis}
        strokeWidth={1.5}
      />
      {/* Center divider */}
      <Line
        x1={150}
        y1={30}
        x2={150}
        y2={230}
        stroke={theme.colors.line.subtle}
        strokeWidth={1}
        strokeDasharray="4,4"
      />
      {/* Pressure zones */}
      {zones.map((z, i) => (
        <Ellipse
          key={i}
          cx={z.cx}
          cy={z.cy}
          rx={z.rx}
          ry={z.ry}
          fill={z.color}
        />
      ))}
      {/* Labels */}
    </Svg>
  );
};

export const DashboardScreen: React.FC = () => {
  const { fatigueScore, gsiScore, cadence, stanceAsymmetry, alerts } = useSessionStore();

  const riskLevel = getRiskLevel(fatigueScore);
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  // Derive symmetry mock data from store
  const latestStride = mockStrides[0];
  const stance = {
    left: latestStride?.leftStance ?? 255,
    right: latestStride?.rightStance ?? 262,
  };

  const recentAlerts = alerts.slice(0, 3);

  const alertSeverityColor = (sev: string) => {
    if (sev === 'danger') return theme.colors.semantic.danger;
    if (sev === 'warning') return theme.colors.semantic.warning;
    return theme.colors.brand.primary;
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Section 1: Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>GOOD MORNING</Text>
          <Text style={styles.athleteName}>Alex Runner</Text>
          <Text style={styles.date}>{today}</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable android_ripple={null} style={styles.bellBtn}>
            <Feather name="bell" size={20} color={theme.colors.text.secondary} />
          </Pressable>
          <RiskBadge level={riskLevel} />
        </View>
      </View>
      <View style={styles.headerSeparator} />

      {/* ── Section 2: Metric Strip ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.metricStrip}
        style={styles.metricScrollView}
      >
        <MetricCard
          title="FATIGUE"
          value={fatigueScore.toFixed(2)}
          accentColor={getFatigueColor(fatigueScore)}
          trend={fatigueScore > 0.5 ? 'up' : 'neutral'}
          subtitle="Index score"
          index={0}
        />
        <MetricCard
          title="SYMMETRY"
          value={gsiScore.toFixed(2)}
          accentColor={theme.colors.brand.primary}
          trend={gsiScore > 0.9 ? 'neutral' : 'down'}
          subtitle="GSI score"
          index={1}
        />
        <MetricCard
          title="CADENCE"
          value={cadence}
          unit="spm"
          accentColor={theme.colors.brand.tertiary}
          trend="neutral"
          subtitle="Steps/min"
          index={2}
        />
        <MetricCard
          title="ASYMMETRY"
          value={stanceAsymmetry.toFixed(1)}
          unit="%"
          accentColor={getAsymColor(stanceAsymmetry)}
          trend={stanceAsymmetry > 10 ? 'up' : 'neutral'}
          subtitle="Stance delta"
          index={3}
        />
      </ScrollView>

      {/* ── Section 3: Foot Pressure ── */}
      <GlowCard
        glowColor={theme.colors.brand.primary}
        intensity="low"
        style={styles.section}
      >
        <View style={styles.cardInner}>
          <SectionHeader title="Plantar Pressure" subtitle="FSR Module" />
          <View style={styles.footVizContainer}>
            <FootPressureViz />
            <View style={styles.footLegend}>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: theme.colors.chart.left }]} />
                <Text style={styles.legendText}>LEFT FOOT</Text>
              </View>
              <View style={styles.legendRow}>
                <View style={[styles.legendDot, { backgroundColor: theme.colors.chart.right }]} />
                <Text style={styles.legendText}>RIGHT FOOT</Text>
              </View>
            </View>
          </View>
          {/* Connecting banner */}
          <View style={styles.connectingBanner}>
            <Text style={styles.connectingText}>
              FSR PRESSURE MODULE — CONNECTING IN NEXT PHASE
            </Text>
          </View>
        </View>
      </GlowCard>

      {/* ── Section 4: Symmetry ── */}
      <View style={styles.section}>
        <SectionHeader title="Stride Symmetry" subtitle="Per-stride comparison" />
        <SymmetryBar
          leftValue={stance.left}
          rightValue={stance.right}
          label="STANCE TIME"
          unit="ms"
          threshold={15}
        />
        <SymmetryBar
          leftValue={265}
          rightValue={272}
          label="STRIDE LENGTH"
          unit="cm"
          threshold={10}
        />
        <SymmetryBar
          leftValue={88}
          rightValue={91}
          label="SWING TIME"
          unit="ms"
          threshold={12}
        />
      </View>

      {/* ── Section 5: Alert Feed ── */}
      <View style={styles.section}>
        <SectionHeader
          title="Alerts"
          action="VIEW ALL"
          onActionPress={() => {}}
        />
        {recentAlerts.map((alert, i) => (
          <View key={alert.id}>
            <Pressable android_ripple={null} style={styles.alertRow}>
              <View
                style={[
                  styles.alertDot,
                  { backgroundColor: alertSeverityColor(alert.severity) },
                ]}
              />
              <View style={styles.alertCenter}>
                <Text style={styles.alertText}>{alert.description}</Text>
                <Text style={styles.alertTime}>{alert.timeAgo}</Text>
              </View>
              <View
                style={[
                  styles.alertBadge,
                  { borderColor: alertSeverityColor(alert.severity) + '60' },
                ]}
              >
                <Text
                  style={[
                    styles.alertBadgeText,
                    { color: alertSeverityColor(alert.severity) },
                  ]}
                >
                  {alert.severity.toUpperCase()}
                </Text>
              </View>
            </Pressable>
            {i < recentAlerts.length - 1 && (
              <View style={styles.alertSeparator} />
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: theme.colors.bg.base,
  },
  content: {
    paddingBottom: 100,
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: theme.space[5],
    paddingBottom: theme.space[4],
  },
  greeting: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginBottom: 4,
  },
  athleteName: {
    fontSize: theme.type.size.xl,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
    marginBottom: 2,
  },
  date: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: theme.space[2],
  },
  bellBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.bg.elevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.line.default,
  },
  headerSeparator: {
    height: 1,
    backgroundColor: theme.colors.line.subtle,
    marginHorizontal: theme.space[5],
    marginBottom: theme.space[5],
  },
  metricScrollView: {
    marginBottom: theme.space[5],
  },
  metricStrip: {
    flexDirection: 'row',
    paddingHorizontal: theme.space[5],
    gap: theme.space[3],
  },
  section: {
    marginHorizontal: theme.space[5],
    marginBottom: theme.space[6],
  },
  cardInner: {
    padding: theme.space[4],
    zIndex: 1,
  },
  footVizContainer: {
    alignItems: 'center',
    marginBottom: theme.space[3],
  },
  footLegend: {
    flexDirection: 'row',
    gap: theme.space[5],
    marginTop: theme.space[2],
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
  },
  connectingBanner: {
    borderWidth: 1,
    borderColor: theme.colors.line.default,
    borderStyle: 'dashed',
    borderRadius: 6,
    paddingVertical: theme.space[2],
    paddingHorizontal: theme.space[3],
    alignItems: 'center',
    marginTop: theme.space[2],
  },
  connectingText: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    textAlign: 'center',
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.space[3],
    gap: theme.space[3],
  },
  alertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  alertCenter: {
    flex: 1,
  },
  alertText: {
    fontSize: theme.type.size.sm,
    color: theme.colors.text.primary,
    marginBottom: 2,
  },
  alertTime: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
  },
  alertBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: theme.space[2],
    paddingVertical: 2,
  },
  alertBadgeText: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.wide,
  },
  alertSeparator: {
    height: 1,
    backgroundColor: theme.colors.line.subtle,
  },
});
