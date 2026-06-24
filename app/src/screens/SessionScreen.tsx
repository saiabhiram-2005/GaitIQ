import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, Dimensions, StatusBar,
  Pressable, Animated, StyleSheet, Modal, TouchableOpacity, Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useSessionStore } from '../store/useSessionStore';
import { useAuthStore } from '../store/useAuthStore';
import { colors, typography, borderRadius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { GlassCard } from '../components/GlassCard';
import { OrangePillButton } from '../components/OrangePillButton';
import { SensorCard } from '../components/SensorCard';
import { BodyOverlay } from '../components/BodyOverlay';
import { SessionService } from '../services/SessionService';

const { width } = Dimensions.get('window');
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ── Pre-Session Gate ──────────────────────────────────────────────────────────
const PreSessionView = ({ onBegin }: { onBegin: () => void }) => {
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();
  const kneeConnected = useSessionStore(s => s.kneeConnected);
  const vestConnected = useSessionStore(s => s.vestConnected);
  const simConnected = useSessionStore(s => s.simConnected);
  const isScanning = useSessionStore(s => s.isScanning);
  const triggerRescan = useSessionStore(s => s.triggerRescan);
  const demoMode = useSessionStore(s => s.demoMode);
  const setDemoMode = useSessionStore(s => s.setDemoMode);

  const hasData = kneeConnected || vestConnected || simConnected || demoMode;

  const slideAnim = useRef(new Animated.Value(30)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  }, []);

  const kneeStatus = kneeConnected ? 'connected' : isScanning ? 'scanning' : 'disconnected';
  const vestStatus = vestConnected ? 'connected' : isScanning ? 'scanning' : 'disconnected';

  return (
    <View style={[styles.preContainer, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['rgba(255,122,26,0.05)', 'transparent']} style={[StyleSheet.absoluteFillObject, { height: 250 }]} />

      <ScrollView contentContainerStyle={styles.preContentScroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={[{ flex: 1, justifyContent: 'center', opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          {/* Header */}
          <View style={styles.preHeader}>
            <View style={styles.preBadge}>
              <View style={[styles.preBadgeDot, { backgroundColor: hasData ? colors.semantic.success : colors.semantic.warning }]} />
              <Text style={[styles.preBadgeText, { color: hasData ? colors.semantic.success : colors.semantic.warning }]}>
                {hasData ? 'SENSORS READY' : 'CONNECTING…'}
              </Text>
            </View>
            <Text style={[styles.preTitle, { color: textPrimary }]}>Movement{'\n'}Assessment</Text>
            <Text style={[styles.preSubtitle, { color: textSecondary }]}>
              Ensure both sensors are connected before beginning your session
            </Text>
          </View>

          {/* Sensor cards */}
          <View style={{ gap: 12, marginBottom: 36 }}>
            <SensorCard name="Knee Sensor" subtitle="Left Knee IMU • Heel strike & flexion" icon="activity" status={kneeStatus} rssi={-52} />
            <SensorCard name="Smart Vest" subtitle="Chest IMU • Posture & trunk kinematics" icon="shield" status={vestStatus} rssi={-61} />
          </View>

          {/* Rescan */}
          {!hasData && !demoMode && (
            <TouchableOpacity onPress={triggerRescan} style={styles.rescanBtn} disabled={isScanning}>
              <Feather name="refresh-cw" size={14} color={colors.brand.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.rescanText, { color: colors.brand.primary }]}>
                {isScanning ? 'Scanning for sensors…' : 'Rescan for sensors'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Demo Mode Toggle */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 24, paddingHorizontal: 16 }}>
            <Text style={{ color: textPrimary, fontSize: 16, fontWeight: '600', marginRight: 12 }}>Demo Mode</Text>
            <Switch 
              value={demoMode} 
              onValueChange={setDemoMode} 
              trackColor={{ false: bgSeparator, true: colors.brand.primary }}
              thumbColor={colors.bg.base}
            />
          </View>

          {/* Begin button — only active when connected OR when simConnected for testing */}
          <OrangePillButton
            label="Begin Session"
            onPress={onBegin}
            disabled={!hasData}
            size="lg"
          />

          {!hasData && (
            <Text style={[styles.preHint, { color: textTertiary }]}>
              Connect at least one sensor to begin
            </Text>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
};

// ── End Session Confirmation Modal ────────────────────────────────────────────
const EndSessionModal = ({ visible, onConfirm, onCancel, duration }: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  duration: string;
}) => {
  const { bgCard, textPrimary, textSecondary, bgSeparator } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={[styles.modalCard, { backgroundColor: bgCard }]}>
          <Feather name="square" size={32} color={colors.semantic.danger} style={{ marginBottom: 16 }} />
          <Text style={[styles.modalTitle, { color: textPrimary }]}>End Session?</Text>
          <Text style={[styles.modalSubtitle, { color: textSecondary }]}>
            Session duration: {duration}
          </Text>
          <Text style={[styles.modalBody, { color: textSecondary }]}>
            Your session data will be saved and you can replay it in the Analysis tab.
          </Text>
          <View style={[styles.modalDivider, { backgroundColor: bgSeparator }]} />
          <TouchableOpacity onPress={onConfirm} style={styles.modalConfirm}>
            <Text style={styles.modalConfirmText}>End & Save Session</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onCancel} style={styles.modalCancel}>
            <Text style={[styles.modalCancelText, { color: textSecondary }]}>Continue Session</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// ── Fatigue Arc ───────────────────────────────────────────────────────────────
const FatigueArc = ({ score }: { score: number }) => {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const radius = 110;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    Animated.spring(progressAnim, {
      toValue: score,
      useNativeDriver: false,
      tension: 20,
      friction: 8,
    }).start();
  }, [score]);

  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  const color =
    score < 0.4 ? colors.semantic.success :
    score < 0.7 ? colors.semantic.warning :
    colors.semantic.danger;

  const statusText = score < 0.4 ? 'Performing Well' : score < 0.7 ? 'Monitor Load' : 'Reduce Intensity';
  const svgSize = radius * 2 + strokeWidth;

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: svgSize, height: svgSize, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={svgSize} height={svgSize}>
          <Circle cx="50%" cy="50%" r={radius} stroke="rgba(255,255,255,0.06)" strokeWidth={strokeWidth} fill="transparent" />
          <AnimatedCircle
            cx="50%" cy="50%" r={radius}
            stroke={color} strokeWidth={strokeWidth} fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${svgSize / 2} ${svgSize / 2})`}
          />
        </Svg>
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={styles.arcLabel}>FATIGUE</Text>
            <Text style={[styles.arcValue, { color }]}>{Math.round(score * 100)}</Text>
          </View>
        </View>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: color + '20' }]}>
        <View style={[styles.statusDot, { backgroundColor: color }]} />
        <Text style={[styles.statusText, { color }]}>{statusText}</Text>
      </View>
    </View>
  );
};

// ── Main Session Screen ───────────────────────────────────────────────────────
export const SessionScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { bgBase, textPrimary, textSecondary, textTertiary, bgSeparator } = useTheme();

  // Session state from store
  const activeSession = useSessionStore(s => s.activeSession);
  const startSession = useSessionStore(s => s.startSession);
  const stopSession = useSessionStore(s => s.stopSession);
  const fatigueScore = useSessionStore(s => s.fatigueScore);
  const gsiScore = useSessionStore(s => s.gsiScore);
  const cadence = useSessionStore(s => s.cadence);
  const forwardLean = useSessionStore(s => s.forwardLean);
  const lateralTilt = useSessionStore(s => s.lateralTilt);
  const verticalBounce = useSessionStore(s => s.verticalBounce);

  // Local timer — only ticks when activeSession is true
  const [timer, setTimer] = useState(0);
  const [showEndModal, setShowEndModal] = useState(false);

  // Pulsing record dot
  const pulseAnim = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    if (!activeSession) {
      setTimer(0);
      return;
    }
    // Start timer
    const interval = setInterval(() => setTimer(t => t + 1), 1000);
    // Start pulse
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 600, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      clearInterval(interval);
      loop.stop();
    };
  }, [activeSession]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleEndPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowEndModal(true);
  }, []);

  const handleEndConfirm = useCallback(async () => {
    setShowEndModal(false);

    const user = useAuthStore.getState().user;
    const store = useSessionStore.getState();

    if (user && store.sessionStartTime) {
      // Save to Supabase in the background — don't block navigation
      SessionService.saveSession({
        userId:           user.id,
        startedAt:        store.sessionStartTime,
        strideHistory:    store.strideHistory,
        fatigueScore:     store.fatigueScore,
        gsiScore:         store.gsiScore,
        cadence:          store.cadence,
        forwardLean:      store.forwardLean,
        lateralTilt:      store.lateralTilt,
        verticalBounce:   store.verticalBounce,
        trunkSwayRate:    store.trunkSwayRate,
        kneeFlexion:      store.kneeFlexion,
        kneeValgus:       store.kneeValgus,
        kneeImpactShock:  store.kneeImpactShock,
        strideVariability: store.strideVariability,
        leanVariability:  store.leanVariability,
      }).then(({ id, error }) => {
        if (error) {
          console.warn('[Session] Save error:', error);
          alert('Failed to save session: ' + error);
        } else {
          console.log('[Session] Saved as', id);
        }
      });
    }

    stopSession();
    setTimer(0);
    navigation.navigate('Analysis');
  }, [stopSession, navigation]);

  const stanceAsymmetry = Math.abs(1.0 - gsiScore) * 100;

  // ── PRE-SESSION GATE ────────────────────────────────────────────────────────
  if (!activeSession) {
    return (
      <PreSessionView
        onBegin={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          startSession();
        }}
      />
    );
  }

  // ── ACTIVE SESSION ──────────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: bgBase }]}>
      <StatusBar barStyle="light-content" />

      {/* End Confirmation Modal */}
      <EndSessionModal
        visible={showEndModal}
        duration={formatTime(timer)}
        onConfirm={handleEndConfirm}
        onCancel={() => setShowEndModal(false)}
      />

      {/* ── TOP BAR ── */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Animated.View style={[styles.recDot, { opacity: pulseAnim }]} />
          <Text style={[styles.recText, { color: textTertiary }]}>REC</Text>
        </View>

        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.timerLabel, { color: textTertiary }]}>LIVE SESSION</Text>
          <Text style={[styles.timerText, { color: textPrimary }]}>{formatTime(timer)}</Text>
        </View>

        {/* END button — prominently placed and functional */}
        <Pressable
          onPress={handleEndPress}
          style={({ pressed }) => [
            styles.endButton,
            { opacity: pressed ? 0.7 : 1 }
          ]}
        >
          <LinearGradient
            colors={[colors.semantic.danger + 'CC', colors.semantic.danger]}
            style={styles.endGradient}
          >
            <Feather name="square" size={14} color="#FFF" style={{ marginRight: 5 }} />
            <Text style={styles.endText}>END</Text>
          </LinearGradient>
        </Pressable>
      </View>

      <View style={[styles.topSeparator, { backgroundColor: bgSeparator }]} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
      >
        {/* ── FATIGUE RING ── */}
        <View style={{ alignItems: 'center', marginTop: 24, marginBottom: 28 }}>
          <FatigueArc score={fatigueScore} />
        </View>

        {/* ── KEY METRICS GRID ── */}
        <View style={styles.metricsGrid}>
          {[
            { label: 'GSI', value: gsiScore.toFixed(3), color: gsiScore > 0.9 ? colors.semantic.success : colors.brand.primary },
            { label: 'CADENCE', value: `${cadence}`, unit: 'spm', color: colors.brand.primary },
            { label: 'ASYM', value: `${stanceAsymmetry.toFixed(1)}%`, color: stanceAsymmetry > 15 ? colors.semantic.danger : colors.brand.purple },
          ].map((m, i) => (
            <GlassCard key={i} style={{ flex: 1 }} padding={14}>
              <Text style={[styles.metricLabel, { color: textTertiary }]}>{m.label}</Text>
              <Text style={[styles.metricValue, { color: m.color }]}>{m.value}</Text>
              {m.unit && <Text style={[styles.metricUnit, { color: textTertiary }]}>{m.unit}</Text>}
            </GlassCard>
          ))}
        </View>

        {/* ── LIVE BODY OVERLAY ── */}
        <View style={{ alignItems: 'center', marginBottom: 16 }}>
          <Text style={[styles.cardTitle, { color: textTertiary, marginLeft: 16, alignSelf: 'flex-start' }]}>LIVE POSTURE</Text>
          <GlassCard padding={16} style={{ width: width - 32 }}>
              <BodyOverlay 
               forwardLean={forwardLean} 
               lateralTilt={lateralTilt} 
               kneeValgus={useSessionStore.getState().kneeValgus}
               cadence={cadence}
               width={width - 64} 
               height={280} 
             />
          </GlassCard>
        </View>

        {/* ── TRUNK KINEMATICS ── */}
        <GlassCard style={styles.trunkCard} padding={16}>
          <Text style={[styles.cardTitle, { color: textTertiary }]}>TRUNK KINEMATICS</Text>
          <View style={styles.trunkRow}>
            {[
              { icon: 'arrow-up-right' as const, label: 'Forward Lean', value: `${forwardLean.toFixed(1)}°`, color: forwardLean > 10 ? colors.semantic.danger : colors.brand.primary },
              { icon: 'sliders' as const, label: 'Lateral Tilt', value: `${lateralTilt.toFixed(1)}°`, color: colors.brand.teal },
              { icon: 'activity' as const, label: 'Vert Bounce', value: `${verticalBounce.toFixed(2)}g`, color: colors.brand.exercise },
            ].map((item, i) => (
              <React.Fragment key={i}>
                {i > 0 && <View style={[styles.trunkDivider, { backgroundColor: bgSeparator }]} />}
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <Feather name={item.icon} size={16} color={item.color} style={{ marginBottom: 4 }} />
                  <Text style={[styles.trunkValue, { color: textPrimary }]}>{item.value}</Text>
                  <Text style={[styles.trunkLabel, { color: textTertiary }]}>{item.label}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>
        </GlassCard>

        {/* ── LIVE STRIDE FEED ── */}
        <GlassCard style={styles.strideCard} noPadding>
          <View style={[styles.strideHeader, { borderBottomColor: bgSeparator }]}>
            <Text style={[styles.cardTitle, { color: textTertiary }]}>LIVE STRIDES</Text>
            <Text style={[styles.cardTitle, { color: textTertiary }]}>LAST 5</Text>
          </View>
          {Array.from({ length: 5 }).map((_, i) => {
            const isAlert = i === 0 && stanceAsymmetry > 15;
            return (
              <View
                key={i}
                style={[
                  styles.strideRow,
                  {
                    borderBottomColor: bgSeparator,
                    borderBottomWidth: i < 4 ? 1 : 0,
                    backgroundColor: isAlert ? colors.semantic.dangerMuted : 'transparent',
                  }
                ]}
              >
                <Text style={[styles.strideIndex, { color: textTertiary }]}>#{2045 - i}</Text>
                <Text style={[styles.strideVal, { color: colors.brand.teal }]}>L: 24{5 - i}ms</Text>
                <Text style={[styles.strideVal, { color: colors.brand.primary }]}>R: 25{2 + i}ms</Text>
                <Text style={[styles.strideAsym, { color: isAlert ? colors.semantic.danger : textSecondary, fontWeight: isAlert ? '700' : '400' }]}>
                  {isAlert ? stanceAsymmetry.toFixed(1) : (3.1 + i * 0.2).toFixed(1)}%
                </Text>
              </View>
            );
          })}
        </GlassCard>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },

  // Pre-session
  preContainer: { flex: 1 },
  preContentScroll: { flexGrow: 1, paddingHorizontal: 24, justifyContent: 'center', paddingTop: 60, paddingBottom: 60 },
  preHeader: { marginBottom: 36 },
  preBadge: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  preBadgeDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  preBadgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  preTitle: { fontSize: 42, fontWeight: '800', lineHeight: 46, marginBottom: 12 },
  preSubtitle: { fontSize: typography.sizes.body, lineHeight: 26 },
  rescanBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  rescanText: { fontSize: typography.sizes.subhead, fontWeight: '600' },
  preHint: { textAlign: 'center', fontSize: typography.sizes.caption1, marginTop: 12 },

  // Top bar
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 12 },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.semantic.danger, marginRight: 6 },
  recText: { fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  timerLabel: { fontSize: 10, letterSpacing: 2, fontWeight: '600' },
  timerText: { fontSize: typography.sizes.title2, fontWeight: '700', fontVariant: ['tabular-nums'] },
  endButton: { borderRadius: borderRadius.full, overflow: 'hidden' },
  endGradient: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: borderRadius.full },
  endText: { color: '#FFF', fontWeight: '700', fontSize: typography.sizes.footnote, letterSpacing: 0.5 },
  topSeparator: { height: 1, marginBottom: 4 },

  // Fatigue arc
  arcLabel: { fontSize: 10, color: 'rgba(255,255,255,0.4)', letterSpacing: 2, fontWeight: '600' },
  arcValue: { fontSize: 60, fontWeight: '800', lineHeight: 64 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 7, borderRadius: borderRadius.full, marginTop: 12 },
  statusDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 8 },
  statusText: { fontSize: typography.sizes.footnote, fontWeight: '600' },

  // Metrics grid
  metricsGrid: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 16 },
  metricLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  metricValue: { fontSize: typography.sizes.title3, fontWeight: '800' },
  metricUnit: { fontSize: 10, marginTop: 2 },

  // Trunk
  trunkCard: { marginHorizontal: 16, marginBottom: 16 },
  cardTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12 },
  trunkRow: { flexDirection: 'row', alignItems: 'center' },
  trunkDivider: { width: 1, height: 40, marginHorizontal: 8 },
  trunkValue: { fontSize: typography.sizes.subhead, fontWeight: '700' },
  trunkLabel: { fontSize: 10, marginTop: 2 },

  // Stride
  strideCard: { marginHorizontal: 16, marginBottom: 16 },
  strideHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  strideRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12 },
  strideIndex: { flex: 1, fontSize: typography.sizes.footnote, fontVariant: ['tabular-nums'] },
  strideVal: { flex: 1, fontSize: typography.sizes.footnote, fontVariant: ['tabular-nums'] },
  strideAsym: { flex: 1, textAlign: 'right', fontSize: typography.sizes.footnote, fontVariant: ['tabular-nums'] },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  modalCard: { borderRadius: borderRadius.xl, padding: 28, alignItems: 'center', width: '100%' },
  modalTitle: { fontSize: typography.sizes.title2, fontWeight: '800', marginBottom: 6 },
  modalSubtitle: { fontSize: typography.sizes.footnote, marginBottom: 12, letterSpacing: 0.3 },
  modalBody: { fontSize: typography.sizes.subhead, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  modalDivider: { width: '100%', height: 1, marginBottom: 8 },
  modalConfirm: { paddingVertical: 16, width: '100%', alignItems: 'center' },
  modalConfirmText: { fontSize: typography.sizes.body, fontWeight: '700', color: colors.semantic.danger },
  modalCancel: { paddingVertical: 14, width: '100%', alignItems: 'center' },
  modalCancelText: { fontSize: typography.sizes.body },
});
