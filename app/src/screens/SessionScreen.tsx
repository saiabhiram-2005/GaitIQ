import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  Animated,
  Dimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Svg, { Circle, Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { theme } from '../theme';
import { useSessionStore } from '../store/useSessionStore';
import { RiskBadge } from '../components/RiskBadge';
import { LiveStrideFeed } from '../components/LiveStrideFeed';
import { usePulseAnimation, useScalePress } from '../utils/animations';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RING_SIZE = 240;
const RING_RADIUS = 100;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const STROKE_WIDTH = 12;

function getRiskLevel(fatigue: number): 'safe' | 'caution' | 'critical' {
  if (fatigue < 0.4) return 'safe';
  if (fatigue < 0.7) return 'caution';
  return 'critical';
}

function getFatigueStatus(score: number): string {
  if (score < 0.4) return 'PERFORMING WELL';
  if (score < 0.7) return 'MONITOR FATIGUE';
  return '⚠ REDUCE INTENSITY';
}

function getFatigueColor(score: number): string {
  if (score < 0.4) return theme.colors.semantic.success;
  if (score < 0.7) return theme.colors.semantic.warning;
  return theme.colors.semantic.danger;
}

interface FatigueRingProps {
  score: number;
}

const FatigueRing: React.FC<FatigueRingProps> = ({ score }) => {
  const clampedScore = Math.max(0, Math.min(1, score));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - clampedScore);
  const fatigueColor = getFatigueColor(score);
  const status = getFatigueStatus(score);

  return (
    <View style={styles.ringContainer}>
      <Svg
        width={RING_SIZE}
        height={RING_SIZE}
        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      >
        <Defs>
          <SvgLinearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={theme.colors.brand.primary} />
            <Stop offset="1" stopColor={theme.colors.brand.secondary} />
          </SvgLinearGradient>
        </Defs>
        {/* Background ring */}
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          stroke={theme.colors.line.subtle}
          strokeWidth={STROKE_WIDTH}
        />
        {/* Foreground arc */}
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth={STROKE_WIDTH}
          strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90, ${RING_SIZE / 2}, ${RING_SIZE / 2})`}
        />
      </Svg>

      {/* Inner content */}
      <View style={styles.ringInner}>
        <Text style={styles.ringLabel}>FATIGUE INDEX</Text>
        <Text style={[styles.ringValue, { color: fatigueColor }]}>
          {score.toFixed(2)}
        </Text>
        <Text style={[styles.ringStatus, { color: fatigueColor }]}>
          {status}
        </Text>
      </View>
    </View>
  );
};

export const SessionScreen: React.FC = () => {
  const { fatigueScore, gsiScore, cadence, stanceAsymmetry, strideHistory, activeSession } = useSessionStore();
  const [seconds, setSeconds] = useState(0);
  const [showEndModal, setShowEndModal] = useState(false);
  const modalAnim = useRef(new Animated.Value(300)).current;
  const pulseOpacity = usePulseAnimation(0.3, 1.0, 900);
  const { onPressIn, onPressOut, animatedStyle: stopBtnStyle } = useScalePress(0.9);
  const riskLevel = getRiskLevel(fatigueScore);

  // Session timer
  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (s: number): string => {
    const h = Math.floor(s / 3600).toString().padStart(2, '0');
    const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${h}:${m}:${sec}`;
  };

  const openEndModal = () => {
    setShowEndModal(true);
    Animated.timing(modalAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const closeEndModal = () => {
    Animated.timing(modalAnim, {
      toValue: 300,
      duration: 250,
      useNativeDriver: true,
    }).start(() => setShowEndModal(false));
  };

  const getAsymColor = (a: number) => {
    if (a < 5) return theme.colors.semantic.success;
    if (a < 15) return theme.colors.semantic.warning;
    return theme.colors.semantic.danger;
  };

  return (
    <View style={styles.screen}>
      {/* ── Top Bar ── */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} android_ripple={null}>
          <Feather name="chevron-down" size={22} color={theme.colors.text.secondary} />
        </Pressable>
        <View style={styles.topCenter}>
          <Text style={styles.liveLabel}>LIVE SESSION</Text>
          <Text style={styles.timer}>{formatTime(seconds)}</Text>
        </View>
        <RiskBadge level={riskLevel} />
      </View>

      {/* Recording indicator */}
      <View style={styles.recordingRow}>
        <Animated.View style={[styles.recDot, { opacity: pulseOpacity }]} />
        <Text style={styles.recLabel}>RECORDING</Text>
      </View>

      {/* ── Fatigue Ring ── */}
      <View style={styles.ringSection}>
        <FatigueRing score={fatigueScore} />
      </View>

      {/* ── 3 stat tiles ── */}
      <View style={styles.statRow}>
        <View style={[styles.statTile, { borderTopColor: theme.colors.brand.tertiary }]}>
          <Text style={styles.statValue}>{cadence}</Text>
          <Text style={styles.statLabel}>CADENCE</Text>
          <Text style={styles.statUnit}>spm</Text>
        </View>
        <View style={[styles.statTile, { borderTopColor: theme.colors.brand.primary }]}>
          <Text style={styles.statValue}>{gsiScore.toFixed(2)}</Text>
          <Text style={styles.statLabel}>GSI</Text>
          <Text style={styles.statUnit}>index</Text>
        </View>
        <View style={[styles.statTile, { borderTopColor: getAsymColor(stanceAsymmetry) }]}>
          <Text style={[styles.statValue, { color: getAsymColor(stanceAsymmetry) }]}>
            {stanceAsymmetry.toFixed(1)}%
          </Text>
          <Text style={styles.statLabel}>ASYM</Text>
          <Text style={styles.statUnit}>stance</Text>
        </View>
      </View>

      {/* ── Live Stride Feed ── */}
      <View style={styles.feedSection}>
        <View style={styles.feedHeader}>
          <Text style={styles.feedLabel}>LIVE STRIDES</Text>
          <Text style={styles.feedCount}>{strideHistory.length} recorded</Text>
        </View>
        <LiveStrideFeed strides={strideHistory} maxRows={6} />
      </View>

      {/* ── Stop FAB ── */}
      <Animated.View style={[styles.fab, stopBtnStyle]}>
        <Pressable
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          onPress={openEndModal}
          android_ripple={null}
          style={styles.fabBtn}
        >
          <Feather name="square" size={26} color="#fff" />
        </Pressable>
      </Animated.View>

      {/* ── End Session Modal ── */}
      <Modal
        visible={showEndModal}
        transparent
        animationType="none"
        onRequestClose={closeEndModal}
      >
        <Pressable style={styles.modalOverlay} onPress={closeEndModal}>
          <Animated.View
            style={[
              styles.modalSheet,
              { transform: [{ translateY: modalAnim }] },
            ]}
          >
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>END SESSION?</Text>
            <Text style={styles.modalSubtitle}>
              {formatTime(seconds)} elapsed · {strideHistory.length} strides recorded
            </Text>
            <View style={styles.modalBtns}>
              <Pressable
                style={styles.cancelBtn}
                onPress={closeEndModal}
                android_ripple={null}
              >
                <Text style={styles.cancelBtnText}>CANCEL</Text>
              </Pressable>
              <Pressable
                style={styles.confirmBtn}
                onPress={closeEndModal}
                android_ripple={null}
              >
                <Text style={styles.confirmBtnText}>CONFIRM</Text>
              </Pressable>
            </View>
          </Animated.View>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg.base,
    paddingTop: 60,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.space[5],
    marginBottom: theme.space[2],
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: theme.colors.bg.elevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.line.default,
  },
  topCenter: {
    alignItems: 'center',
  },
  liveLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginBottom: 2,
  },
  timer: {
    fontSize: theme.type.size.xl,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.primary,
    fontVariant: ['tabular-nums'],
    letterSpacing: theme.type.tracking.wide,
  },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space[2],
    marginBottom: theme.space[3],
  },
  recDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.semantic.danger,
  },
  recLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.secondary,
    letterSpacing: theme.type.tracking.widest,
  },
  ringSection: {
    alignItems: 'center',
    marginBottom: theme.space[4],
  },
  ringContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringInner: {
    position: 'absolute',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  ringLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginBottom: 4,
  },
  ringValue: {
    fontSize: theme.type.size.display,
    fontWeight: theme.type.weight.black,
    letterSpacing: theme.type.tracking.tight,
    lineHeight: 60,
  },
  ringStatus: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
    marginTop: 4,
    textAlign: 'center',
  },
  statRow: {
    flexDirection: 'row',
    paddingHorizontal: theme.space[5],
    gap: theme.space[3],
    marginBottom: theme.space[4],
  },
  statTile: {
    flex: 1,
    backgroundColor: theme.colors.bg.elevated,
    borderRadius: 8,
    padding: theme.space[3],
    alignItems: 'center',
    borderTopWidth: 2,
    borderTopColor: theme.colors.brand.primary,
  },
  statValue: {
    fontSize: theme.type.size.lg,
    fontWeight: theme.type.weight.bold,
    color: theme.colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: theme.type.size.micro,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.tertiary,
    letterSpacing: theme.type.tracking.widest,
    marginTop: 2,
  },
  statUnit: {
    fontSize: theme.type.size.micro,
    color: theme.colors.text.tertiary,
  },
  feedSection: {
    flex: 1,
    paddingHorizontal: theme.space[5],
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.space[3],
  },
  feedLabel: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.secondary,
    letterSpacing: theme.type.tracking.wider,
  },
  feedCount: {
    fontSize: theme.type.size.xs,
    color: theme.colors.text.tertiary,
  },
  fab: {
    position: 'absolute',
    bottom: 40,
    right: 24,
    ...theme.shadow.glow(theme.colors.semantic.danger),
  },
  fabBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.semantic.danger,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: theme.colors.bg.overlay,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: theme.space[6],
    paddingBottom: 48,
    borderTopWidth: 1,
    borderTopColor: theme.colors.line.emphasis,
  },
  modalHandle: {
    width: 36,
    height: 4,
    backgroundColor: theme.colors.line.emphasis,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: theme.space[5],
  },
  modalTitle: {
    fontSize: theme.type.size.xxl,
    fontWeight: theme.type.weight.black,
    color: theme.colors.text.primary,
    marginBottom: theme.space[2],
    letterSpacing: theme.type.tracking.tight,
  },
  modalSubtitle: {
    fontSize: theme.type.size.sm,
    color: theme.colors.text.secondary,
    marginBottom: theme.space[6],
  },
  modalBtns: {
    flexDirection: 'row',
    gap: theme.space[3],
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.colors.line.emphasis,
    borderRadius: 8,
    paddingVertical: theme.space[4],
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.semibold,
    color: theme.colors.text.secondary,
    letterSpacing: theme.type.tracking.wide,
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: theme.colors.semantic.danger,
    borderRadius: 8,
    paddingVertical: theme.space[4],
    alignItems: 'center',
    ...theme.shadow.glow(theme.colors.semantic.danger),
  },
  confirmBtnText: {
    fontSize: theme.type.size.sm,
    fontWeight: theme.type.weight.black,
    color: '#fff',
    letterSpacing: theme.type.tracking.wide,
  },
});
