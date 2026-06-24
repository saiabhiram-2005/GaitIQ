import React, { useRef, useEffect } from 'react';
import {
  View, Text, ScrollView, Dimensions, StatusBar,
  TouchableOpacity, Animated, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSessionStore } from '../store/useSessionStore';
import { useAuthStore } from '../store/useAuthStore';
import { colors, typography, borderRadius, shadows } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { MovementScoreRing } from '../components/MovementScoreRing';
import { GlassCard } from '../components/GlassCard';
import { MetricCard } from '../components/MetricCard';
import { SensorCard } from '../components/SensorCard';
import { FitnessCard } from '../components/FitnessCard';
import { SparkLine } from '../components/SparkLine';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    title: 'Heel Strike & Loading',
    subtitle: 'A loading rate below 70 BW/s significantly reduces tibial stress fracture risk',
    category: 'IMPACT ANALYSIS',
    backgroundColor: '#1A1A2E', icon: 'activity' as any,
    tips: ['Keep heel strike directly under your centre of mass', 'Loading rate below 70 BW/s reduces fracture risk significantly', 'Shortening stride by 5–10% can reduce heel impact forces by up to 20%'],
    image: require('../../assets/images_home/image1.jpeg'),
  },
  {
    title: 'Cadence Optimisation',
    subtitle: 'Elite runners average 180spm — aim for 170–180 as your training target',
    category: 'EFFICIENCY',
    backgroundColor: '#0D2137', icon: 'zap' as any,
    tips: ['Elite runners average 180spm', 'Increasing cadence 5–10% reduces ground contact time', 'Cadence drops with fatigue — below 160spm, consider slowing down'],
    image: require('../../assets/images_home/image2.jpeg'),
  },
  {
    title: 'Gait Symmetry',
    subtitle: 'Symmetry below 85% GSI indicates meaningful load imbalance',
    category: 'BALANCE',
    backgroundColor: '#1A0A2E', icon: 'sliders' as any,
    tips: ['GSI < 85% = significant imbalance between feet', 'Old injuries cause compensatory asymmetry', 'Asymmetry naturally increases with fatigue — your system warns early'],
    image: require('../../assets/images_home/image3.jpeg'),
  },
  {
    title: 'Fatigue Management',
    subtitle: 'Your fatigue score reflects biomechanical stress, not just perceived effort',
    category: 'RECOVERY',
    backgroundColor: '#1A0D00', icon: 'battery' as any,
    tips: ['Fatigue score > 0.7 → injury risk increases significantly', 'Last 20% of a run carries 60% of total injury risk', 'Recovery runs should keep fatigue score below 0.4'],
    image: require('../../assets/images_home/image4.jpg'),
  },
];

export const DashboardScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgBase, bgCard, textPrimary, textSecondary, textTertiary, bgSeparator, isDark } = useTheme();

  const fatigueScore = useSessionStore(s => s.fatigueScore);
  const gsiScore = useSessionStore(s => s.gsiScore);
  const cadence = useSessionStore(s => s.cadence);
  const forwardLean = useSessionStore(s => s.forwardLean);
  const lateralTilt = useSessionStore(s => s.lateralTilt);
  const verticalBounce = useSessionStore(s => s.verticalBounce);
  const trunkSwayRate = useSessionStore(s => s.trunkSwayRate);
  const kneeConnected = useSessionStore(s => s.kneeConnected);
  const vestConnected = useSessionStore(s => s.vestConnected);
  const simConnected = useSessionStore(s => s.simConnected);
  const triggerRescan = useSessionStore(s => s.triggerRescan);
  const isScanning = useSessionStore(s => s.isScanning);

  // Composite movement score: inverse of fatigue, weighted with gsi and cadence
  const movementScore = Math.round(
    ((1 - fatigueScore) * 0.4 + gsiScore * 0.35 + Math.min(1, cadence / 180) * 0.25) * 100
  );

  const { user } = useAuthStore();
  const fullName = (user?.user_metadata?.full_name as string) || user?.email?.split('@')[0] || 'Athlete';
  const firstName = fullName.split(' ')[0];
  const initials = fullName.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();

  const headerFade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerFade, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const isConnected = kneeConnected || vestConnected || simConnected;

  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      >
        {/* ── HEADER ── */}
        <Animated.View style={[styles.header, { paddingTop: insets.top + 12, opacity: headerFade }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greeting, { color: textTertiary }]}>{greeting}</Text>
            <Text style={[styles.name, { color: textPrimary }]}>{firstName}</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('Me')}
            style={[styles.avatar, { backgroundColor: colors.brand.primaryMuted, borderColor: colors.brand.primary }]}
          >
            <Text style={styles.avatarText}>{initials}</Text>
            <View style={[styles.statusDot, { backgroundColor: isConnected ? colors.semantic.success : colors.semantic.danger }]} />
          </TouchableOpacity>
        </Animated.View>

        <View style={[styles.separator, { backgroundColor: bgSeparator }]} />

        {/* ── HERO: MOVEMENT SCORE ── */}
        <LinearGradient
          colors={['rgba(255,122,26,0.05)', 'transparent']}
          style={styles.heroGradient}
        >
          <GlassCard style={styles.heroCard} padding={28}>
            <Text style={[styles.sectionLabel, { color: textTertiary }]}>TODAY'S PERFORMANCE</Text>
            <View style={styles.heroContent}>
              <MovementScoreRing score={movementScore} size={180} />
              <View style={styles.heroStats}>
                {[
                  { label: 'Fatigue', value: `${Math.round(fatigueScore * 100)}`, unit: '%', color: fatigueScore > 0.7 ? colors.semantic.danger : fatigueScore > 0.4 ? colors.semantic.warning : colors.semantic.success },
                  { label: 'Symmetry', value: `${Math.round(gsiScore * 100)}`, unit: '%', color: gsiScore > 0.9 ? colors.semantic.success : gsiScore > 0.85 ? colors.brand.primary : colors.semantic.warning },
                  { label: 'Cadence', value: `${cadence}`, unit: 'spm', color: colors.brand.primary },
                ].map((stat, i) => (
                  <View key={i} style={styles.heroStatItem}>
                    <Text style={[styles.heroStatValue, { color: stat.color }]}>{stat.value}<Text style={{ fontSize: 12, color: textTertiary }}>{stat.unit}</Text></Text>
                    <Text style={[styles.heroStatLabel, { color: textTertiary }]}>{stat.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </GlassCard>
        </LinearGradient>

        {/* ── METRIC CARDS ROW 1 ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>BIOMECHANICS</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metricsScroll}>
          <MetricCard
            label="Trunk Lean"
            value={forwardLean.toFixed(1)}
            unit="°"
            color={forwardLean > 10 ? colors.semantic.danger : forwardLean > 6 ? colors.semantic.warning : colors.semantic.success}
            trend={forwardLean > 8 ? 'up' : 'flat'}
            trendGood="down"
            sparkData={[4.5, 5.0, 5.8, 6.2, 6.5, 6.8, forwardLean]}
            style={{ width: 148, marginRight: 12 }}
            subtitle={forwardLean > 10 ? 'Excessive lean' : 'Normal range'}
          />
          <MetricCard
            label="Lateral Tilt"
            value={lateralTilt.toFixed(1)}
            unit="°"
            color={colors.chart.cadence}
            trend="flat"
            sparkData={[1.2, 1.4, 1.3, 1.5, 1.4, 1.6, lateralTilt]}
            style={{ width: 148, marginRight: 12 }}
          />
          <MetricCard
            label="Vert Bounce"
            value={verticalBounce.toFixed(2)}
            unit="g"
            color={colors.brand.teal}
            trend={verticalBounce > 0.3 ? 'up' : 'flat'}
            trendGood="down"
            sparkData={[0.12, 0.14, 0.13, 0.15, 0.14, 0.16, verticalBounce]}
            style={{ width: 148, marginRight: 12 }}
          />
          <MetricCard
            label="Trunk Sway"
            value={trunkSwayRate.toFixed(0)}
            unit="°/s"
            color={colors.brand.purple}
            style={{ width: 148, marginRight: 16 }}
          />
        </ScrollView>

        {/* ── SENSORS STATUS ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>SENSORS</Text>
          {!isScanning ? (
            <TouchableOpacity onPress={triggerRescan}>
              <Text style={[styles.sectionAction, { color: colors.brand.primary }]}>Rescan</Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.sectionAction, { color: textTertiary }]}>Scanning…</Text>
          )}
        </View>
        <View style={styles.sensorRow}>
          <SensorCard
            name="Knee Sensor"
            subtitle="Left knee IMU"
            icon="activity"
            status={kneeConnected ? 'connected' : isScanning ? 'scanning' : 'disconnected'}
            rssi={-52}
          />
          <SensorCard
            name="Smart Vest"
            subtitle="Chest posture sensor"
            icon="shield"
            status={vestConnected ? 'connected' : isScanning ? 'scanning' : 'disconnected'}
            rssi={-61}
          />
        </View>

        {/* ── FITNESS INSIGHTS ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>BIOMECHANICS INSIGHTS</Text>
          <Text style={[styles.sectionAction, { color: colors.brand.primary }]}>{SLIDES.length} topics</Text>
        </View>
        <View style={{ paddingHorizontal: 16 }}>
          <FitnessCard slides={SLIDES} />
        </View>

        {/* ── GSI SPARKLINE CARD ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionLabel, { color: textTertiary }]}>GAIT SYMMETRY TREND</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Analysis')}>
            <Text style={[styles.sectionAction, { color: colors.brand.primary }]}>Full Analysis →</Text>
          </TouchableOpacity>
        </View>
        <View style={{ paddingHorizontal: 16 }}>
          <GlassCard padding={20}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <View>
                <Text style={[styles.gsiValue, { color: gsiScore > 0.9 ? colors.semantic.success : colors.brand.primary }]}>
                  {gsiScore.toFixed(3)}
                </Text>
                <Text style={[styles.gsiLabel, { color: textTertiary }]}>GAIT SYMMETRY INDEX</Text>
              </View>
              <View style={[styles.gsiBadge, {
                backgroundColor: gsiScore >= 0.85 ? colors.semantic.successMuted : colors.semantic.warningMuted,
              }]}>
                <Text style={[styles.gsiBadgeText, {
                  color: gsiScore >= 0.85 ? colors.semantic.success : colors.semantic.warning
                }]}>
                  {gsiScore >= 0.9 ? 'EXCELLENT' : gsiScore >= 0.85 ? 'GOOD' : 'MONITOR'}
                </Text>
              </View>
            </View>
            <SparkLine
              data={[0.88, 0.91, 0.93, 0.95, 0.92, 0.96, gsiScore]}
              color={colors.semantic.success}
              width={width - 72}
              height={48}
              filled
              lastDot
            />
          </GlassCard>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 16 },
  greeting: { fontSize: typography.sizes.footnote, fontWeight: '500', letterSpacing: 0.3 },
  name: { fontSize: typography.sizes.title1, fontWeight: '800', marginTop: 2 },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarText: { fontSize: typography.sizes.subhead, fontWeight: '700', color: colors.brand.primary },
  statusDot: { position: 'absolute', top: -1, right: -1, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.bg.base },
  separator: { height: 1, marginBottom: 20 },
  heroGradient: { paddingHorizontal: 16, marginBottom: 28 },
  heroCard: {},
  heroContent: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  heroStats: { flex: 1, paddingLeft: 20, gap: 20 },
  heroStatItem: {},
  heroStatValue: { fontSize: 24, fontWeight: '800' },
  heroStatLabel: { fontSize: typography.sizes.caption2, letterSpacing: 0.5, marginTop: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 },
  sectionLabel: { fontSize: typography.sizes.caption2, fontWeight: '700', letterSpacing: 1.5 },
  sectionAction: { fontSize: typography.sizes.footnote, fontWeight: '600' },
  metricsScroll: { paddingHorizontal: 16, paddingBottom: 4, marginBottom: 28 },
  sensorRow: { flexDirection: 'column', gap: 12, paddingHorizontal: 16, marginBottom: 28 },
  gsiValue: { fontSize: typography.sizes.title2, fontWeight: '800' },
  gsiLabel: { fontSize: typography.sizes.caption2, letterSpacing: 1, marginTop: 2 },
  gsiBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: borderRadius.full },
  gsiBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
});
