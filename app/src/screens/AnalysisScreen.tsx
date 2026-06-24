import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Dimensions, StatusBar,
  TouchableOpacity, StyleSheet, Animated, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import Svg, { Rect, Polyline, Polygon, Line, Text as SvgText, Defs, ClipPath } from 'react-native-svg';
import { useSessionStore } from '../store/useSessionStore';
import { useAuthStore } from '../store/useAuthStore';
import { SessionService } from '../services/SessionService';
import type { SessionSummary } from '../services/SessionService';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import { BodyOverlay } from '../components/BodyOverlay';
import Slider from '@react-native-community/slider';

const { width } = Dimensions.get('window');

// ── Glow Chart ────────────────────────────────────────────────────────────────
const GlowLineChart = ({
  data, color, label, width: w, height: h,
}: { data: number[]; color: string; label: string; width: number; height: number }) => {
  const animValue = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(animValue, { toValue: 1, duration: 900, useNativeDriver: false }).start();
  }, []);

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const padV = 8;

  const pts = data.map((val, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - padV - ((val - min) / range) * (h - padV * 2);
    return `${x},${y}`;
  }).join(' ');

  const poly = `0,${h} ${pts} ${w},${h}`;
  const animW = animValue.interpolate({ inputRange: [0, 1], outputRange: [0, w] });

  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h}>
        <Defs>
          <ClipPath id={`clip_${label}`}>
            <Rect x="0" y="0" width={w} height={h} />
          </ClipPath>
        </Defs>
        {/* Threshold lines */}
        {[0.4, 0.7].map((thresh, i) => (
          <Line
            key={i}
            x1="0" y1={h - padV - ((thresh - min) / range) * (h - padV * 2)}
            x2={w} y2={h - padV - ((thresh - min) / range) * (h - padV * 2)}
            stroke={i === 0 ? colors.semantic.warning : colors.semantic.danger}
            strokeWidth={1}
            strokeDasharray="4,4"
            opacity={0.4}
          />
        ))}
      </Svg>
      <Animated.View style={{ width: animW, height: h, overflow: 'hidden', position: 'absolute', top: 0, left: 0 }}>
        <Svg width={w} height={h}>
          <Polygon points={poly} fill={color + '18'} />
          <Polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
};

// ── Risk Bar ──────────────────────────────────────────────────────────────────
const RiskBar = ({ label, pct }: { label: string; pct: number }) => {
  const { textPrimary, textSecondary } = useTheme();
  const widthAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(widthAnim, { toValue: pct, duration: 800, useNativeDriver: false }).start();
  }, [pct]);

  const color = pct < 30 ? colors.semantic.success : pct < 60 ? colors.semantic.warning : colors.semantic.danger;
  const risk = pct < 30 ? 'Low' : pct < 60 ? 'Moderate' : 'High';

  return (
    <View style={{ marginBottom: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={{ fontSize: typography.sizes.subhead, color: textPrimary, fontWeight: '500' }}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: typography.sizes.caption1, color, fontWeight: '700' }}>{risk}</Text>
          <Text style={{ fontSize: typography.sizes.subhead, fontWeight: '700', color }}>{Math.round(pct)}%</Text>
        </View>
      </View>
      <View style={{ height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
        <Animated.View style={{
          width: widthAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
          height: '100%',
          backgroundColor: color,
          borderRadius: 3,
        }} />
      </View>
    </View>
  );
};

export const AnalysisScreen = () => {
  const insets = useSafeAreaInsets();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const chartW = width - 64;
  const { user } = useAuthStore();

  const kneeImpactShock = useSessionStore(s => s.kneeImpactShock);
  const gsiScore        = useSessionStore(s => s.gsiScore);
  const kneeValgus      = useSessionStore(s => s.kneeValgus);
  const fatigueScore    = useSessionStore(s => s.fatigueScore);
  const cadence         = useSessionStore(s => s.cadence);

  // Real session history from Supabase
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [selectedSession, setSelectedSession] = useState<SessionSummary | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Replay State
  const [sessionStrides, setSessionStrides] = useState<any[]>([]);
  const [scrubIndex, setScrubIndex] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    setHistoryLoading(true);
    SessionService.fetchSessionHistory(user.id).then(data => {
      setSessions(data);
      if (data.length > 0) setSelectedSession(data[0]);
      setHistoryLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (selectedSession) {
      SessionService.fetchSessionStrides(selectedSession.id).then(strides => {
        setSessionStrides(strides);
        setScrubIndex(Math.max(0, strides.length - 1));
      });
    } else {
      setSessionStrides([]);
      setScrubIndex(0);
    }
  }, [selectedSession]);

  // Use selected session data if available, else fall back to live sensor data
  const displayFatigue  = selectedSession?.avg_fatigue   ?? fatigueScore;
  const displayGsi      = selectedSession?.avg_gsi        ?? gsiScore;
  const displayCadence  = selectedSession?.avg_cadence    ?? cadence;
  const displayDuration = selectedSession
    ? `${Math.floor(selectedSession.duration_sec / 60)}m ${selectedSession.duration_sec % 60}s`
    : '—';
  const displayStrides  = selectedSession?.stride_count ?? 0;
  const displayRisk     = selectedSession?.injury_risk_score ?? 0;

  const sfRisk = Math.min(100, Math.max(0, (kneeImpactShock / 8) * 100)) || 22;
  const pfRisk = Math.min(100, Math.max(0, (1 - displayGsi) * 100 * 5)) || 41;
  const itbRisk = Math.min(100, Math.max(0, (Math.abs(kneeValgus) / 10) * 100)) || 12;

  const fatigueHistory = [0.08, 0.14, 0.22, 0.31, 0.45, 0.52, 0.63, 0.71, 0.74, displayFatigue];
  const cadenceHistory = [160, 162, 165, 163, 168, 164, 166, 161, 159, displayCadence];
  const gsiHistory     = [0.88, 0.91, 0.93, 0.90, 0.95, 0.92, 0.96, 0.93, 0.94, displayGsi];

  const headerFade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerFade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>

        {/* Header */}
        <Animated.View style={[styles.header, { paddingTop: insets.top + 12, opacity: headerFade }]}>
          <Text style={[styles.title, { color: textPrimary }]}>Analysis</Text>
          <Text style={[styles.subtitle, { color: textTertiary }]}>Biomechanics breakdown</Text>
        </Animated.View>

        {/* Session Picker — real data from Supabase */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sessionPicker}>
          {sessions.length === 0 && !historyLoading && (
            <View style={[styles.sessionChip, { backgroundColor: colors.brand.primaryMuted, borderColor: colors.brand.primary }]}>
              <Text style={[styles.sessionChipText, { color: colors.brand.primary }]}>Current Session</Text>
            </View>
          )}
          {sessions.map((s, i) => {
            const isActive = selectedSession?.id === s.id;
            const label = i === 0 ? 'Latest' : new Date(s.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSelectedSession(s)}
                style={[styles.sessionChip, {
                  backgroundColor: isActive ? colors.brand.primary : 'rgba(255,255,255,0.06)',
                  borderColor: isActive ? colors.brand.primary : 'transparent',
                }]}
              >
                <Text style={[styles.sessionChipText, { color: isActive ? '#FFF' : textSecondary }]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.body}>
          {/* ── Summary Cards ── */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionLabel, { color: textTertiary }]}>SESSION SUMMARY</Text>
            {historyLoading && <ActivityIndicator size="small" color={colors.brand.primary} />}
          </View>
          <View style={styles.summaryRow}>
            {[
              { label: 'Duration',    value: displayDuration,                    icon: 'clock',      color: colors.brand.primary },
              { label: 'Strides',     value: displayStrides > 0 ? displayStrides.toLocaleString() : '—', icon: 'activity', color: colors.brand.exercise },
              { label: 'Peak Fatigue', value: `${Math.round(displayFatigue * 100)}%`, icon: 'zap', color: displayFatigue > 0.7 ? colors.semantic.danger : colors.semantic.success },
              { label: 'Avg GSI',     value: displayGsi.toFixed(2),              icon: 'sliders',    color: colors.chart.gsi },
            ].map((card, i) => (
              <GlassCard key={i} style={{ flex: 1 }} padding={12}>
                <Feather name={card.icon as any} size={14} color={card.color} style={{ marginBottom: 6 }} />
                <Text style={[styles.sumValue, { color: textPrimary }]}>{card.value}</Text>
                <Text style={[styles.sumLabel, { color: textTertiary }]}>{card.label}</Text>
              </GlassCard>
            ))}
          </View>

          {/* ── Replay Scrubber & Overlay ── */}
          {sessionStrides.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionLabel, { color: textTertiary }]}>SESSION REPLAY</Text>
                <Text style={[styles.sectionHint, { color: textTertiary }]}>
                  Stride {scrubIndex + 1} / {sessionStrides.length}
                </Text>
              </View>
              
              <GlassCard style={{ marginBottom: 24, alignItems: 'center' }} padding={16}>
                <BodyOverlay
                  forwardLean={sessionStrides[scrubIndex].forward_lean_deg ?? 0}
                  lateralTilt={sessionStrides[scrubIndex].lateral_tilt_deg ?? 0}
                  kneeValgus={sessionStrides[scrubIndex].knee_valgus_deg ?? 0}
                  cadence={sessionStrides[scrubIndex].cadence_spm ?? 0}
                  width={width - 64}
                  height={280}
                />
                
                <View style={{ width: '100%', marginTop: 20 }}>
                  <Slider
                    style={{ width: '100%', height: 40 }}
                    minimumValue={0}
                    maximumValue={Math.max(0, sessionStrides.length - 1)}
                    step={1}
                    value={scrubIndex}
                    onValueChange={val => setScrubIndex(val)}
                    minimumTrackTintColor={colors.brand.primary}
                    maximumTrackTintColor={bgSeparator}
                    thumbTintColor={colors.brand.primary}
                  />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 }}>
                    <Text style={{ fontSize: 10, color: textTertiary }}>Start</Text>
                    <Text style={{ fontSize: 10, color: textTertiary }}>End</Text>
                  </View>
                </View>
                
                <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-around', marginTop: 16 }}>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 10, color: textTertiary, marginBottom: 2 }}>FATIGUE</Text>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: textPrimary }}>
                      {Math.round((sessionStrides[scrubIndex].fatigue_score ?? 0) * 100)}%
                    </Text>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 10, color: textTertiary, marginBottom: 2 }}>VALGUS</Text>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: textPrimary }}>
                      {Number(sessionStrides[scrubIndex].knee_valgus_deg ?? 0).toFixed(1)}°
                    </Text>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ fontSize: 10, color: textTertiary, marginBottom: 2 }}>LEAN</Text>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: textPrimary }}>
                      {Number(sessionStrides[scrubIndex].forward_lean_deg ?? 0).toFixed(1)}°
                    </Text>
                  </View>
                </View>
              </GlassCard>
            </>
          )}

          {/* ── Trend Analysis Gating ── */}
          {sessions.length >= 10 ? (
            <>
              {/* ── Fatigue Curve ── */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionLabel, { color: textTertiary }]}>FATIGUE PROGRESSION</Text>
                <Text style={[styles.sectionHint, { color: textTertiary }]}>--- 0.4 Amber  --- 0.7 Red</Text>
              </View>
              <GlassCard style={{ marginBottom: 24 }} padding={20}>
                <GlowLineChart data={fatigueHistory} color={colors.brand.primary} label="fatigue" width={chartW} height={160} />
              </GlassCard>

              {/* ── Cadence & GSI side by side ── */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionLabel, { color: textTertiary }]}>CADENCE & SYMMETRY</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
                <GlassCard style={{ flex: 1 }} padding={16}>
                  <Text style={[styles.chartCardTitle, { color: textTertiary }]}>Cadence (spm)</Text>
                  <GlowLineChart data={cadenceHistory} color={colors.chart.cadence} label="cadence" width={(width - 88) / 2} height={100} />
                </GlassCard>
                <GlassCard style={{ flex: 1 }} padding={16}>
                  <Text style={[styles.chartCardTitle, { color: textTertiary }]}>GSI Score</Text>
                  <GlowLineChart data={gsiHistory} color={colors.chart.gsi} label="gsi" width={(width - 88) / 2} height={100} />
                </GlassCard>
              </View>
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionLabel, { color: textTertiary }]}>TREND ANALYSIS</Text>
              </View>
              <GlassCard style={{ marginBottom: 24, alignItems: 'center' }} padding={28}>
                <Feather name="lock" size={28} color={textTertiary} style={{ marginBottom: 12 }} />
                <Text style={[styles.emptyTitle, { color: textPrimary }]}>Unlock Trend Analysis</Text>
                <Text style={[styles.emptyText, { color: textSecondary }]}>
                  Complete {10 - sessions.length} more sessions to unlock longitudinal AI insights, fatigue progression graphs, and biomechanical trend analysis.
                </Text>
              </GlassCard>
            </>
          )}

          {/* ── Injury Risk ── */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionLabel, { color: textTertiary }]}>INJURY RISK ASSESSMENT</Text>
          </View>
          <GlassCard style={{ marginBottom: 24 }} padding={20}>
            <RiskBar label="Stress Fracture" pct={sfRisk} />
            <RiskBar label="Plantar Fasciitis" pct={pfRisk} />
            <RiskBar label="ITB Syndrome" pct={itbRisk} />
          </GlassCard>

          {/* ── Recommendations ── */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionLabel, { color: textTertiary }]}>AI RECOMMENDATIONS</Text>
          </View>
          <GlassCard padding={20}>
            {[
              { icon: 'check-circle' as const, color: colors.semantic.success, text: 'Loading rate is well controlled. Excellent cadence maintenance above 160spm.' },
              { icon: 'alert-triangle' as const, color: colors.semantic.warning, text: 'Mild leftward asymmetry detected. Consider strengthening left hip abductors.' },
              { icon: 'check-circle' as const, color: colors.semantic.success, text: 'Knee valgus angle remains in optimal range. ITB risk currently low.' },
            ].map((rec, i) => (
              <View key={i} style={[styles.recRow, i > 0 && { borderTopWidth: 1, borderTopColor: bgSeparator, paddingTop: 14 }]}>
                <Feather name={rec.icon} size={16} color={rec.color} style={{ marginTop: 1, marginRight: 12 }} />
                <Text style={[styles.recText, { color: textSecondary }]}>{rec.text}</Text>
              </View>
            ))}
          </GlassCard>

          {/* Empty state hint for prior sessions */}
          <GlassCard style={{ marginTop: 24, alignItems: 'center' }} padding={28}>
            <Feather name="database" size={28} color={textTertiary} style={{ marginBottom: 12 }} />
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>More sessions coming</Text>
            <Text style={[styles.emptyText, { color: textSecondary }]}>
              Complete more sessions to unlock historical trend comparisons and streak analysis.
            </Text>
          </GlassCard>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: typography.sizes.largeTitle, fontWeight: '800' },
  subtitle: { fontSize: typography.sizes.subhead, marginTop: 4 },
  sessionPicker: { paddingHorizontal: 20, paddingBottom: 8, gap: 8 },
  sessionChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: borderRadius.full, borderWidth: 1 },
  sessionChipText: { fontSize: typography.sizes.footnote, fontWeight: '600' },
  body: { paddingHorizontal: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 8 },
  sectionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  sectionHint: { fontSize: 9, letterSpacing: 0.5 },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  sumValue: { fontSize: typography.sizes.footnote, fontWeight: '700', marginBottom: 2 },
  sumLabel: { fontSize: 9, letterSpacing: 0.5 },
  chartCardTitle: { fontSize: 10, fontWeight: '600', letterSpacing: 1, marginBottom: 10 },
  recRow: { flexDirection: 'row', marginBottom: 14 },
  recText: { flex: 1, fontSize: typography.sizes.subhead, lineHeight: 22 },
  emptyTitle: { fontSize: typography.sizes.headline, fontWeight: '700', marginBottom: 8 },
  emptyText: { fontSize: typography.sizes.subhead, textAlign: 'center', lineHeight: 22 },
});
