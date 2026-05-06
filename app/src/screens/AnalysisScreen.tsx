import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Dimensions,
} from 'react-native';
import Svg, {
  Rect,
  Line,
  Polyline,
  Polygon,
  Path,
  Text as SvgText,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Circle,
} from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';
import { GlowCard } from '../components/GlowCard';
import { SectionHeader } from '../components/SectionHeader';
import { mockSessionHistory } from '../data/mockData';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_PADDING = theme.space[5] * 2 + 32; // account for card padding
const CHART_WIDTH = SCREEN_WIDTH - CHART_PADDING;
const CHART_HEIGHT = 180;
const Y_LABEL_WIDTH = 30;
const PLOT_WIDTH = CHART_WIDTH - Y_LABEL_WIDTH;

interface ChartPoint {
  minute: number;
  fatigue: number;
  gsiStance: number;
  gsiLength: number;
  gsiSwing: number;
}

function normalizePoints(
  data: ChartPoint[],
  key: keyof ChartPoint,
  minY: number,
  maxY: number,
): string {
  if (data.length === 0) return '';
  return data
    .map((d, i) => {
      const x = Y_LABEL_WIDTH + (i / (data.length - 1)) * PLOT_WIDTH;
      const y = CHART_HEIGHT - ((d[key] as number - minY) / (maxY - minY)) * (CHART_HEIGHT - 20) - 10;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildAreaPolygon(points: string, height: number): string {
  if (!points) return '';
  const arr = points.split(' ');
  const first = arr[0].split(',');
  const last = arr[arr.length - 1].split(',');
  return `${first[0]},${height} ${points} ${last[0]},${height}`;
}

const FatigueChart: React.FC<{ data: ChartPoint[] }> = ({ data }) => {
  const plotData = data.slice(0, 61);
  const points = normalizePoints(plotData, 'fatigue', 0, 1);
  const polygon = buildAreaPolygon(points, CHART_HEIGHT);

  // Threshold y (0.7 out of 0-1 range)
  const threshY = CHART_HEIGHT - (0.7 / 1) * (CHART_HEIGHT - 20) - 10;

  // Zone fills
  const zone1Y = CHART_HEIGHT - (0.4 / 1) * (CHART_HEIGHT - 20) - 10;
  const zone2Y = threshY;

  const lastPt = plotData[plotData.length - 1];
  const lastX = Y_LABEL_WIDTH + PLOT_WIDTH;
  const lastY = CHART_HEIGHT - (lastPt.fatigue / 1) * (CHART_HEIGHT - 20) - 10;

  return (
    <Svg width={CHART_WIDTH} height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
      {/* Zone fills */}
      <Rect x={Y_LABEL_WIDTH} y={zone2Y} width={PLOT_WIDTH} height={CHART_HEIGHT - zone2Y}
        fill={theme.colors.semantic.danger + '10'} />
      <Rect x={Y_LABEL_WIDTH} y={zone1Y} width={PLOT_WIDTH} height={zone2Y - zone1Y}
        fill={theme.colors.semantic.warning + '10'} />
      <Rect x={Y_LABEL_WIDTH} y={0} width={PLOT_WIDTH} height={zone1Y}
        fill={theme.colors.semantic.success + '10'} />

      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1.0].map((v) => {
        const y = CHART_HEIGHT - (v / 1) * (CHART_HEIGHT - 20) - 10;
        return (
          <Line
            key={v}
            x1={Y_LABEL_WIDTH}
            y1={y}
            x2={CHART_WIDTH}
            y2={y}
            stroke={theme.colors.chart.grid}
            strokeWidth={1}
          />
        );
      })}

      {/* Y-axis labels */}
      {[0, 0.5, 1.0].map((v) => {
        const y = CHART_HEIGHT - (v / 1) * (CHART_HEIGHT - 20) - 10;
        return (
          <SvgText
            key={v}
            x={0}
            y={y + 4}
            fontSize={9}
            fill={theme.colors.text.tertiary}
          >
            {v.toFixed(1)}
          </SvgText>
        );
      })}

      {/* Threshold dashed line */}
      <Line
        x1={Y_LABEL_WIDTH}
        y1={threshY}
        x2={CHART_WIDTH}
        y2={threshY}
        stroke={theme.colors.semantic.danger}
        strokeWidth={1}
        strokeDasharray="4,4"
      />

      {/* Area */}
      <Polygon points={polygon} fill={theme.colors.brand.primary + '20'} />

      {/* Line */}
      <Polyline
        points={points}
        fill="none"
        stroke={theme.colors.brand.primary}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Last point dot */}
      <Circle cx={lastX} cy={lastY} r={4} fill={theme.colors.brand.primary} />

      {/* X-axis labels */}
      {[0, 15, 30, 45, 60].map((min) => {
        const x = Y_LABEL_WIDTH + (min / 60) * PLOT_WIDTH;
        return (
          <SvgText
            key={min}
            x={x}
            y={CHART_HEIGHT}
            fontSize={9}
            fill={theme.colors.text.tertiary}
            textAnchor="middle"
          >
            {min}m
          </SvgText>
        );
      })}
    </Svg>
  );
};

const GsiChart: React.FC<{ data: ChartPoint[] }> = ({ data }) => {
  const plotData = data.slice(0, 61);
  const minY = 0.75;
  const maxY = 1.0;

  const stancePoints = normalizePoints(plotData, 'gsiStance', minY, maxY);
  const lengthPoints = normalizePoints(plotData, 'gsiLength', minY, maxY);
  const swingPoints  = normalizePoints(plotData, 'gsiSwing', minY, maxY);

  // Threshold at 0.85
  const threshY = CHART_HEIGHT - ((0.85 - minY) / (maxY - minY)) * (CHART_HEIGHT - 20) - 10;

  return (
    <View>
      <Svg width={CHART_WIDTH} height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
        {/* Grid */}
        {[0.75, 0.85, 0.95, 1.0].map((v) => {
          const y = CHART_HEIGHT - ((v - minY) / (maxY - minY)) * (CHART_HEIGHT - 20) - 10;
          return (
            <Line key={v} x1={Y_LABEL_WIDTH} y1={y} x2={CHART_WIDTH} y2={y}
              stroke={theme.colors.chart.grid} strokeWidth={1} />
          );
        })}
        {/* Y labels */}
        {[0.75, 0.85, 1.0].map((v) => {
          const y = CHART_HEIGHT - ((v - minY) / (maxY - minY)) * (CHART_HEIGHT - 20) - 10;
          return (
            <SvgText key={v} x={0} y={y + 4} fontSize={9} fill={theme.colors.text.tertiary}>
              {v.toFixed(2)}
            </SvgText>
          );
        })}

        {/* Threshold dashed */}
        <Line x1={Y_LABEL_WIDTH} y1={threshY} x2={CHART_WIDTH} y2={threshY}
          stroke={theme.colors.semantic.danger} strokeWidth={1} strokeDasharray="4,4" />

        {/* Lines */}
        <Polyline points={stancePoints} fill="none" stroke={theme.colors.chart.left}
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Polyline points={lengthPoints} fill="none" stroke={theme.colors.chart.right}
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <Polyline points={swingPoints} fill="none" stroke={theme.colors.brand.tertiary}
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

        {/* X labels */}
        {[0, 15, 30, 45, 60].map((min) => {
          const x = Y_LABEL_WIDTH + (min / 60) * PLOT_WIDTH;
          return (
            <SvgText key={min} x={x} y={CHART_HEIGHT} fontSize={9}
              fill={theme.colors.text.tertiary} textAnchor="middle">
              {min}m
            </SvgText>
          );
        })}
      </Svg>

      {/* Legend */}
      <View style={styles.chartLegend}>
        {[
          { color: theme.colors.chart.left, label: 'Stance GSI' },
          { color: theme.colors.chart.right, label: 'Length GSI' },
          { color: theme.colors.brand.tertiary, label: 'Swing GSI' },
        ].map(({ color, label }) => (
          <View key={label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: color }]} />
            <Text style={styles.legendLabel}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const SESSIONS = [
  { id: '1', date: 'Today', risk: 'critical', duration: '01:12:34' },
  { id: '2', date: 'May 6', risk: 'caution', duration: '55:20' },
  { id: '3', date: 'May 5', risk: 'safe', duration: '48:09' },
  { id: '4', date: 'May 3', risk: 'caution', duration: '01:04:12' },
];

const INJURIES = [
  { name: 'Tibial Stress Fracture', risk: 68, factor: 'High heel loading rate + L/R asymmetry >15%' },
  { name: 'Plantar Fasciitis', risk: 42, factor: 'Midfoot load imbalance, arch pronation detected' },
  { name: 'IT Band Syndrome', risk: 25, factor: 'Lateral load pattern within normal range' },
];

const RECOMMENDATIONS = [
  { icon: 'activity', color: theme.colors.brand.primary, text: 'Reduce training intensity by 20% for next 48h', priority: 'HIGH' },
  { icon: 'target', color: theme.colors.semantic.warning, text: 'Focus on heel-strike correction drills', priority: 'MED' },
  { icon: 'heart', color: theme.colors.semantic.success, text: 'Recovery foam rolling routine recommended', priority: 'LOW' },
];

const riskDotColor = (r: string) => {
  if (r === 'critical') return theme.colors.semantic.danger;
  if (r === 'caution') return theme.colors.semantic.warning;
  return theme.colors.semantic.success;
};

const riskBarColor = (risk: number) => {
  if (risk >= 60) return theme.colors.semantic.danger;
  if (risk >= 40) return theme.colors.semantic.warning;
  return theme.colors.semantic.success;
};

const priorityColor = (p: string) => {
  if (p === 'HIGH') return theme.colors.semantic.danger;
  if (p === 'MED') return theme.colors.semantic.warning;
  return theme.colors.semantic.success;
};

export const AnalysisScreen: React.FC = () => {
  const [selectedSession, setSelectedSession] = useState('1');

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerLabel}>ANALYSIS</Text>
        <Text style={styles.headerTitle}>Performance Report</Text>
      </View>

      {/* Session Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.sessionSelector}
        style={styles.sessionScroll}
      >
        {SESSIONS.map((s) => {
          const selected = s.id === selectedSession;
          return (
            <Pressable
              key={s.id}
              onPress={() => setSelectedSession(s.id)}
              android_ripple={null}
              style={[
                styles.sessionChip,
                selected
                  ? { backgroundColor: theme.colors.brand.primary }
                  : { backgroundColor: theme.colors.bg.elevated },
              ]}
            >
              <View style={[styles.chipRiskDot, { backgroundColor: riskDotColor(s.risk) }]} />
              <Text style={[styles.chipDate, { color: selected ? theme.colors.text.inverse : theme.colors.text.secondary }]}>
                {s.date}
              </Text>
              <Text style={[styles.chipDur, { color: selected ? theme.colors.text.inverse + 'CC' : theme.colors.text.tertiary }]}>
                {s.duration}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Fatigue Chart */}
      <GlowCard glowColor={theme.colors.brand.primary} style={styles.chartCard}>
        <View style={styles.cardPadding}>
          <SectionHeader title="Fatigue Progression" subtitle="0–60 min timeline" />
          <FatigueChart data={mockSessionHistory} />
        </View>
      </GlowCard>

      {/* GSI Chart */}
      <GlowCard glowColor={theme.colors.brand.tertiary} style={styles.chartCard}>
        <View style={styles.cardPadding}>
          <SectionHeader title="Symmetry Index" subtitle="GSI per metric over time" />
          <GsiChart data={mockSessionHistory} />
        </View>
      </GlowCard>

      {/* Injury Risk */}
      <View style={styles.section}>
        <SectionHeader title="Injury Risk Assessment" />
        {INJURIES.map((inj, i) => (
          <View key={i} style={styles.injuryRow}>
            <View style={styles.injuryTop}>
              <Text style={styles.injuryName}>{inj.name}</Text>
              <Text style={[styles.injuryRisk, { color: riskBarColor(inj.risk) }]}>
                {inj.risk}%
              </Text>
            </View>
            <View style={styles.injuryTrack}>
              <View
                style={[
                  styles.injuryFill,
                  { width: `${inj.risk}%`, backgroundColor: riskBarColor(inj.risk) },
                ]}
              />
            </View>
            <Text style={styles.injuryFactor}>{inj.factor}</Text>
          </View>
        ))}
      </View>

      {/* Recommendations */}
      <View style={styles.section}>
        <SectionHeader title="Recommendations" />
        {RECOMMENDATIONS.map((rec, i) => (
          <View key={i} style={styles.recRow}>
            <View style={[styles.recIconBg, { backgroundColor: rec.color + '20' }]}>
              <Feather name={rec.icon as any} size={16} color={rec.color} />
            </View>
            <Text style={styles.recText}>{rec.text}</Text>
            <View style={[styles.priorityTag, { borderColor: priorityColor(rec.priority) + '60' }]}>
              <Text style={[styles.priorityText, { color: priorityColor(rec.priority) }]}>
                {rec.priority}
              </Text>
            </View>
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
    paddingHorizontal: theme.space[5],
    marginBottom: theme.space[5],
  },
  headerLabel: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: theme.type.size.xl,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
  },
  sessionScroll: {
    marginBottom: theme.space[5],
  },
  sessionSelector: {
    paddingHorizontal: theme.space[5],
    gap: theme.space[3],
    flexDirection: 'row',
  },
  sessionChip: {
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[3],
    borderRadius: 6,
    gap: theme.space[1],
  },
  chipRiskDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 2,
  },
  chipDate: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
  },
  chipDur: {
    fontSize: theme.type.size.xs,
  },
  chartCard: {
    marginHorizontal: theme.space[5],
    marginBottom: theme.space[5],
  },
  cardPadding: {
    padding: theme.space[4],
    zIndex: 1,
  },
  chartLegend: {
    flexDirection: 'row',
    gap: theme.space[4],
    marginTop: theme.space[3],
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
  },
  section: {
    paddingHorizontal: theme.space[5],
    marginBottom: theme.space[6],
  },
  injuryRow: {
    marginBottom: theme.space[5],
  },
  injuryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.space[2],
  },
  injuryName: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.primary,
  },
  injuryRisk: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.bold,
    fontVariant: ['tabular-nums'],
  },
  injuryTrack: {
    height: 4,
    backgroundColor: theme.colors.bg.elevated,
    borderRadius: 2,
    marginBottom: theme.space[2],
    overflow: 'hidden',
  },
  injuryFill: {
    height: 4,
    borderRadius: 2,
  },
  injuryFactor: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    marginBottom: theme.space[4],
  },
  recIconBg: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recText: {
    flex: 1,
    fontSize: theme.type.size.sm,
    color: theme.colors.text.primary,
    lineHeight: 20,
  },
  priorityTag: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: theme.space[2],
    paddingVertical: 2,
  },
  priorityText: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.wide,
  },
});
