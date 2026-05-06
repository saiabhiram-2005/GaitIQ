import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { VictoryChart, VictoryLine, VictoryAxis, VictoryArea, VictoryPolarAxis, VictoryTheme } from 'victory-native';
import { theme } from '../theme';
import { mockSessionHistory } from '../data/mockData';

export const AnalysisScreen = () => {
  const [selectedSession, setSelectedSession] = useState(0);

  const sessions = [
    { id: 0, date: 'Today, 10:30 AM', duration: '45m', risk: 'CAUTION' },
    { id: 1, date: 'Yesterday, 08:00 AM', duration: '1h 12m', risk: 'HIGH RISK' },
    { id: 2, date: 'Oct 12, 09:15 AM', duration: '30m', risk: 'SAFE' },
  ];

  // Radar chart data mock
  const radarDataLeft = [
    { x: 'Stance', y: 4 },
    { x: 'Length', y: 3.5 },
    { x: 'Swing', y: 4 },
    { x: 'Cadence', y: 4.5 }
  ];
  const radarDataRight = [
    { x: 'Stance', y: 3 },
    { x: 'Length', y: 3 },
    { x: 'Swing', y: 4.5 },
    { x: 'Cadence', y: 4.5 }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Analysis</Text>
        </View>

        {/* Session Selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sessionScroll}>
          {sessions.map((s, i) => (
            <TouchableOpacity 
              key={s.id} 
              style={[styles.sessionChip, selectedSession === i && styles.sessionChipActive]}
              onPress={() => setSelectedSession(i)}
            >
              <View style={[styles.riskDot, { backgroundColor: s.risk === 'SAFE' ? theme.colors.success : s.risk === 'CAUTION' ? theme.colors.warning : theme.colors.danger }]} />
              <View>
                <Text style={styles.sessionDate}>{s.date}</Text>
                <Text style={styles.sessionDuration}>{s.duration}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Fatigue Chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Fatigue Progression</Text>
          <View style={styles.chartContainer}>
            <VictoryChart height={220} theme={VictoryTheme.material} domainPadding={10}>
              <VictoryAxis 
                style={{
                  axis: {stroke: theme.colors.border},
                  tickLabels: {fill: theme.colors.textSecondary, fontSize: 10}
                }}
              />
              <VictoryAxis 
                dependentAxis 
                domain={[0, 1]}
                style={{
                  axis: {stroke: theme.colors.border},
                  grid: {stroke: theme.colors.border + '50', strokeDasharray: '5'},
                  tickLabels: {fill: theme.colors.textSecondary, fontSize: 10}
                }}
              />
              {/* Alert Threshold */}
              <VictoryLine
                data={[{x: 0, y: 0.7}, {x: 60, y: 0.7}]}
                style={{ data: { stroke: theme.colors.danger, strokeWidth: 1, strokeDasharray: '4,4' } }}
              />
              <VictoryLine
                interpolation="natural"
                data={mockSessionHistory.map(d => ({x: d.minute, y: d.fatigue}))}
                style={{ data: { stroke: theme.colors.primary, strokeWidth: 3 } }}
              />
            </VictoryChart>
          </View>
        </View>

        {/* GSI Chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>GSI Over Time</Text>
          <View style={styles.chartContainer}>
            <VictoryChart height={220} theme={VictoryTheme.material}>
              <VictoryAxis style={{ axis: {stroke: theme.colors.border}, tickLabels: {fill: theme.colors.textSecondary, fontSize: 10} }} />
              <VictoryAxis dependentAxis domain={[0.7, 1.0]} style={{ axis: {stroke: theme.colors.border}, grid: {stroke: theme.colors.border + '50'}, tickLabels: {fill: theme.colors.textSecondary, fontSize: 10} }} />
              <VictoryLine data={[{x: 0, y: 0.85}, {x: 60, y: 0.85}]} style={{ data: { stroke: theme.colors.danger, strokeWidth: 1, strokeDasharray: '4,4' } }} />
              
              <VictoryLine interpolation="natural" data={mockSessionHistory.map(d => ({x: d.minute, y: d.gsiStance}))} style={{ data: { stroke: theme.colors.primary, strokeWidth: 2 } }} />
              <VictoryLine interpolation="natural" data={mockSessionHistory.map(d => ({x: d.minute, y: d.gsiLength}))} style={{ data: { stroke: theme.colors.secondary, strokeWidth: 2 } }} />
              <VictoryLine interpolation="natural" data={mockSessionHistory.map(d => ({x: d.minute, y: d.gsiSwing}))} style={{ data: { stroke: '#8338EC', strokeWidth: 2 } }} />
            </VictoryChart>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}><View style={[styles.legendColor, {backgroundColor: theme.colors.primary}]}/><Text style={styles.legendText}>Stance</Text></View>
              <View style={styles.legendItem}><View style={[styles.legendColor, {backgroundColor: theme.colors.secondary}]}/><Text style={styles.legendText}>Length</Text></View>
              <View style={styles.legendItem}><View style={[styles.legendColor, {backgroundColor: '#8338EC'}]}/><Text style={styles.legendText}>Swing</Text></View>
            </View>
          </View>
        </View>

        {/* Radar Chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Left vs Right Symmetry</Text>
          <View style={[styles.chartContainer, { alignItems: 'center' }]}>
            <VictoryChart polar theme={VictoryTheme.material} height={250}>
              {['Stance', 'Length', 'Swing', 'Cadence'].map((key, i) => (
                <VictoryPolarAxis key={i} dependentAxis={i === 0} labelPlacement="perpendicular" tickValues={[1, 2, 3, 4, 5]} style={{ axis: { stroke: "none" }, grid: { stroke: theme.colors.border }, tickLabels: { fill: "none" }, axisLabel: { fill: theme.colors.textSecondary } }} />
              ))}
              <VictoryPolarAxis labelPlacement="parallel" tickValues={['Stance', 'Length', 'Swing', 'Cadence']} style={{ axis: { stroke: theme.colors.border }, grid: { stroke: theme.colors.border }, tickLabels: { fill: theme.colors.textPrimary, fontSize: 12 } }} />
              <VictoryArea data={radarDataLeft} style={{ data: { fill: theme.colors.primary, fillOpacity: 0.3, stroke: theme.colors.primary, strokeWidth: 2 } }} />
              <VictoryArea data={radarDataRight} style={{ data: { fill: theme.colors.secondary, fillOpacity: 0.3, stroke: theme.colors.secondary, strokeWidth: 2 } }} />
            </VictoryChart>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}><View style={[styles.legendColor, {backgroundColor: theme.colors.primary}]}/><Text style={styles.legendText}>Left Foot</Text></View>
              <View style={styles.legendItem}><View style={[styles.legendColor, {backgroundColor: theme.colors.secondary}]}/><Text style={styles.legendText}>Right Foot</Text></View>
            </View>
          </View>
        </View>

        {/* Injury Risk */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Injury Risk Analysis</Text>
          <View style={styles.riskCard}>
            <RiskBar title="Stress Fracture" percent={65} color={theme.colors.warning} />
            <RiskBar title="Plantar Fasciitis" percent={30} color={theme.colors.success} />
            <RiskBar title="ITB Syndrome" percent={85} color={theme.colors.danger} />
          </View>
        </View>

        {/* Recommendations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recommendations</Text>
          <View style={styles.recCard}>
            <Ionicons name="fitness" size={24} color={theme.colors.danger} style={styles.recIcon} />
            <View style={styles.recTextContainer}>
              <View style={styles.recHeaderRow}>
                <Text style={styles.recPriority}>HIGH PRIORITY</Text>
              </View>
              <Text style={styles.recText}>Reduce session duration by 20% next run to allow IT band recovery. Right stance time was significantly shorter.</Text>
            </View>
          </View>
          <View style={styles.recCard}>
            <Ionicons name="barbell" size={24} color={theme.colors.warning} style={styles.recIcon} />
            <View style={styles.recTextContainer}>
              <View style={styles.recHeaderRow}>
                <Text style={[styles.recPriority, {color: theme.colors.warning}]}>MEDIUM PRIORITY</Text>
              </View>
              <Text style={styles.recText}>Focus on glute activation exercises. Lateral load imbalance indicates poor hip stability during late stance.</Text>
            </View>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const RiskBar = ({ title, percent, color }: { title: string, percent: number, color: string }) => (
  <View style={styles.riskBarContainer}>
    <View style={styles.riskBarHeader}>
      <Text style={styles.riskBarTitle}>{title}</Text>
      <Text style={[styles.riskBarPercent, {color}]}>{percent}%</Text>
    </View>
    <View style={styles.riskBarTrack}>
      <View style={[styles.riskBarFill, { width: `${percent}%`, backgroundColor: color }]} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    padding: theme.spacing.s16,
  },
  headerTitle: {
    fontSize: theme.typography.sizes.xxxl,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  sessionScroll: {
    paddingLeft: theme.spacing.s16,
    marginBottom: theme.spacing.s24,
  },
  sessionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    paddingHorizontal: theme.spacing.s16,
    paddingVertical: theme.spacing.s12,
    borderRadius: theme.borderRadius.lg,
    marginRight: theme.spacing.s12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  sessionChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surfaceElevated + '80',
  },
  riskDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: theme.spacing.s12,
  },
  sessionDate: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.sm,
    fontWeight: theme.typography.weights.semibold,
  },
  sessionDuration: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.xs,
  },
  section: {
    paddingHorizontal: theme.spacing.s16,
    marginBottom: theme.spacing.s32,
  },
  sectionTitle: {
    fontSize: theme.typography.sizes.lg,
    fontWeight: theme.typography.weights.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.s16,
  },
  chartContainer: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.s8,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingBottom: theme.spacing.s16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: theme.spacing.s12,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 2,
    marginRight: theme.spacing.s4,
  },
  legendText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
  },
  riskCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.s16,
  },
  riskBarContainer: {
    marginBottom: theme.spacing.s16,
  },
  riskBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.s8,
  },
  riskBarTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sizes.sm,
  },
  riskBarPercent: {
    fontWeight: theme.typography.weights.bold,
    fontSize: theme.typography.sizes.sm,
  },
  riskBarTrack: {
    height: 8,
    backgroundColor: theme.colors.surface,
    borderRadius: 4,
    overflow: 'hidden',
  },
  riskBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  recCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.s16,
    marginBottom: theme.spacing.s12,
  },
  recIcon: {
    marginRight: theme.spacing.s16,
  },
  recTextContainer: {
    flex: 1,
  },
  recHeaderRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.s4,
  },
  recPriority: {
    color: theme.colors.danger,
    fontSize: theme.typography.sizes.xs,
    fontWeight: theme.typography.weights.bold,
  },
  recText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sizes.sm,
    lineHeight: 20,
  },
});
