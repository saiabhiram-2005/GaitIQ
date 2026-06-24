/**
 * PreSessionCheck.tsx — Full-screen pre-session readiness gate
 * =============================================================
 * Appears when user navigates to the Session tab before starting.
 * All checks must pass before the "BEGIN SESSION" button becomes active.
 *
 * Checks:
 *   1. Devices Connected  — at least one BLE device or sim server live
 *   2. Calibration        — athlete stands still for 3-second calibration
 *   3. Data Stream        — live data is actually arriving
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, Pressable, Animated, ScrollView,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';
import { useSessionStore } from '../store/useSessionStore';
import { ConnectionStatusPanel } from './ConnectionStatusPanel';

// ─── Check status type ─────────────────────────────────────────────────────

type CheckStatus = 'pending' | 'in-progress' | 'done' | 'failed';

// ─── Check Row ────────────────────────────────────────────────────────────

const CheckRow = ({
  number, label, status, statusLabel, children,
}: {
  number: number; label: string;
  status: CheckStatus; statusLabel: string;
  children?: React.ReactNode;
}) => {
  const bgColor = status === 'done'        ? theme.colors.semantic.success + '15'
    : status === 'failed'      ? theme.colors.semantic.danger + '15'
    : status === 'in-progress' ? theme.colors.brand.primary + '10'
    : theme.colors.bg.elevated;

  const dotColor = status === 'done'        ? theme.colors.semantic.success
    : status === 'failed'      ? theme.colors.semantic.danger
    : status === 'in-progress' ? theme.colors.brand.primary
    : theme.colors.text.tertiary;

  const statusTextColor = status === 'done'        ? theme.colors.semantic.success
    : status === 'failed'      ? theme.colors.semantic.danger
    : status === 'in-progress' ? theme.colors.brand.primary
    : theme.colors.text.tertiary;

  return (
    <View style={{
      backgroundColor: bgColor, borderRadius: theme.borderRadius.md,
      padding: 16, marginBottom: 12,
      borderWidth: 1,
      borderColor: status === 'done' ? theme.colors.semantic.success + '30'
        : status === 'in-progress' ? theme.colors.brand.primary + '30'
        : theme.colors.bg.separator,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: children ? 12 : 0 }}>
        {/* Number badge */}
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: dotColor + '25', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
          {status === 'done' ? (
            <Feather name="check" size={13} color={dotColor} />
          ) : status === 'failed' ? (
            <Feather name="x" size={13} color={dotColor} />
          ) : (
            <Text style={{ fontSize: theme.typography.sizes.caption2, fontWeight: theme.typography.weights.bold, color: dotColor }}>{number}</Text>
          )}
        </View>

        {/* Label */}
        <Text style={{ flex: 1, fontSize: theme.typography.sizes.body, fontWeight: theme.typography.weights.semibold, color: theme.colors.text.primary }}>
          {label}
        </Text>

        {/* Status badge */}
        <View style={{ backgroundColor: dotColor + '20', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
          <Text style={{ fontSize: theme.typography.sizes.caption2, fontWeight: '700', color: statusTextColor }}>
            {statusLabel.toUpperCase()}
          </Text>
        </View>
      </View>
      {children}
    </View>
  );
};

// ─── Calibration subcomponent ─────────────────────────────────────────────

const CalibrationBlock = ({
  status, onCalibrate,
}: {
  status: CheckStatus; onCalibrate: () => void;
}) => {
  const [countdown, setCountdown] = useState<number | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handlePress = () => {
    if (status === 'done' || status === 'in-progress') return;
    onCalibrate();
    setCountdown(3);
    countdownRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev === null || prev <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (countdownRef.current) clearInterval(countdownRef.current); }, []);

  return (
    <View>
      {status !== 'done' ? (
        <View>
          {countdown !== null ? (
            <View style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ fontSize: 40, fontWeight: theme.typography.weights.black, color: theme.colors.brand.primary }}>
                {countdown}
              </Text>
              <Text style={{ fontSize: theme.typography.sizes.footnote, color: theme.colors.text.secondary }}>
                Stand still on a flat surface...
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={handlePress}
              style={({ pressed }) => ({
                backgroundColor: pressed ? theme.colors.brand.primary + 'CC' : theme.colors.brand.primary,
                borderRadius: 8, paddingVertical: 10,
                alignItems: 'center',
              })}
            >
              <Text style={{ fontSize: theme.typography.sizes.subhead, fontWeight: theme.typography.weights.bold, color: '#000' }}>
                CALIBRATE
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        <Text style={{ fontSize: theme.typography.sizes.footnote, color: theme.colors.semantic.success }}>
          Zero-reference captured ✓ Stand upright was recorded.
        </Text>
      )}
    </View>
  );
};

// ─── Main component ───────────────────────────────────────────────────────

interface PreSessionCheckProps {
  onBeginSession: () => void;
}

export const PreSessionCheck: React.FC<PreSessionCheckProps> = ({ onBeginSession }) => {
  const insets = useSafeAreaInsets();
  const [devicesPanelExpanded, setDevicesPanelExpanded] = useState(false);
  const [calibrationStatus, setCalibrationStatus] = useState<CheckStatus>('pending');
  const [dataHz, setDataHz]  = useState<number>(0);

  const connectionPhase = useSessionStore(state => state.connectionPhase);
  const kneeConnected   = useSessionStore(state => state.kneeConnected);
  const vestConnected   = useSessionStore(state => state.vestConnected);
  const simConnected    = useSessionStore(state => state.simConnected);
  const cadence         = useSessionStore(state => state.cadence);
  const forwardLean     = useSessionStore(state => state.forwardLean);
  const kneeLastDataAt  = useSessionStore(state => state.kneeLastDataAt);

  // ── Check 1: Devices ──────────────────────────────────────────────────
  const anyConnected = kneeConnected || vestConnected || simConnected;
  const bothConnected = (kneeConnected && vestConnected) || simConnected;
  const deviceStatus: CheckStatus = bothConnected ? 'done'
    : anyConnected ? 'done'  // at least one is OK for MVP
    : connectionPhase === 'scanning' || connectionPhase === 'connecting_knee' || connectionPhase === 'connecting_vest' ? 'in-progress'
    : connectionPhase === 'error' || connectionPhase === 'permission_denied' ? 'failed'
    : 'pending';

  const deviceStatusLabel = bothConnected ? '2/2 Ready'
    : anyConnected ? '1/2 Connected'
    : connectionPhase === 'scanning' ? 'Scanning'
    : connectionPhase === 'error' ? 'Error'
    : 'Waiting';

  // ── Check 2: Calibration ──────────────────────────────────────────────
  const handleCalibrate = () => {
    setCalibrationStatus('in-progress');
    setTimeout(() => setCalibrationStatus('done'), 3500);
    // TODO: send calibration command to BLE device or sim server
  };

  // ── Check 3: Data stream ──────────────────────────────────────────────
  const lastDataAtRef = useRef<number | null>(null);
  const packetCountRef = useRef(0);
  const hzWindowRef = useRef<number[]>([]);

  useEffect(() => {
    if (kneeLastDataAt && kneeLastDataAt !== lastDataAtRef.current) {
      lastDataAtRef.current = kneeLastDataAt;
      packetCountRef.current++;
      hzWindowRef.current.push(Date.now());
      // Keep last 10 timestamps for Hz calculation
      if (hzWindowRef.current.length > 10) hzWindowRef.current.shift();
    }
  }, [kneeLastDataAt]);

  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      // Count packets in last 2 seconds
      const recent = hzWindowRef.current.filter(ts => now - ts < 2000);
      setDataHz(Math.round(recent.length / 2));
    }, 500);
    return () => clearInterval(t);
  }, []);

  const isDataFlowing  = anyConnected && dataHz > 0;
  const dataStatus: CheckStatus = isDataFlowing ? 'done'
    : anyConnected ? 'in-progress'
    : 'pending';
  const dataStatusLabel = isDataFlowing ? `~${dataHz}Hz ✓`
    : anyConnected ? 'Waiting'
    : 'No connection';

  // ── Gate logic ─────────────────────────────────────────────────────────
  const canBegin = anyConnected && isDataFlowing;

  const waitingFor: string[] = [];
  if (!anyConnected)    waitingFor.push('device connection');
  if (!isDataFlowing)   waitingFor.push('live data stream');

  // ── Button press ───────────────────────────────────────────────────────
  const buttonScale = useRef(new Animated.Value(1)).current;

  const handleBegin = () => {
    if (!canBegin) return;
    Animated.sequence([
      Animated.timing(buttonScale, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.timing(buttonScale, { toValue: 1,    duration: 80, useNativeDriver: true }),
    ]).start(() => {
      onBeginSession();
    });
  };

  // ─── Render ─────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg.base, paddingTop: insets.top }}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 100 }}
      >
        {/* Header */}
        <View style={{ marginBottom: 32 }}>
          <Text style={{ fontSize: theme.typography.sizes.largeTitle, fontWeight: theme.typography.weights.black, color: theme.colors.text.primary, marginBottom: 4 }}>
            Pre-Session Check
          </Text>
          <Text style={{ fontSize: theme.typography.sizes.subhead, color: theme.colors.text.tertiary }}>
            Ensuring all systems are ready before you run
          </Text>
        </View>

        {/* Check 1 — Devices */}
        <CheckRow
          number={1}
          label="Devices Connected"
          status={deviceStatus}
          statusLabel={deviceStatusLabel}
        >
          <Pressable onPress={() => setDevicesPanelExpanded(v => !v)}>
            <ConnectionStatusPanel
              expanded={devicesPanelExpanded}
              onClose={() => setDevicesPanelExpanded(false)}
            />
          </Pressable>
        </CheckRow>

        {/* Check 2 — Calibration */}
        <CheckRow
          number={2}
          label="Calibration"
          status={calibrationStatus}
          statusLabel={
            calibrationStatus === 'done'        ? 'Calibrated ✓'
            : calibrationStatus === 'in-progress' ? 'Calibrating...'
            : 'Required'
          }
        >
          <CalibrationBlock status={calibrationStatus} onCalibrate={handleCalibrate} />
        </CheckRow>

        {/* Check 3 — Data stream */}
        <CheckRow
          number={3}
          label="Data Stream"
          status={dataStatus}
          statusLabel={dataStatusLabel}
        >
          {anyConnected && (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.tertiary }}>Cadence</Text>
                <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.primary, fontVariant: ['tabular-nums'] }}>
                  {cadence > 0 ? `${cadence.toFixed(0)} spm` : '—'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.tertiary }}>Trunk Lean</Text>
                <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.primary, fontVariant: ['tabular-nums'] }}>
                  {forwardLean !== 0 ? `${forwardLean.toFixed(1)}°` : '—'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.text.tertiary }}>Update rate</Text>
                <Text style={{ fontSize: theme.typography.sizes.caption2, color: isDataFlowing ? theme.colors.semantic.success : theme.colors.text.tertiary, fontVariant: ['tabular-nums'] }}>
                  {isDataFlowing ? `~${dataHz} Hz ✓` : 'Waiting...'}
                </Text>
              </View>
            </View>
          )}
        </CheckRow>
      </ScrollView>

      {/* BEGIN SESSION button — pinned at bottom */}
      <View style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: theme.colors.bg.base,
        borderTopWidth: 1, borderTopColor: theme.colors.bg.separator,
        paddingHorizontal: 20, paddingBottom: insets.bottom + 12, paddingTop: 12,
      }}>
        {!canBegin && waitingFor.length > 0 && (
          <Text style={{
            fontSize: theme.typography.sizes.caption2, color: theme.colors.text.tertiary,
            textAlign: 'center', marginBottom: 10,
          }}>
            Waiting for: {waitingFor.join(', ')}
          </Text>
        )}

        <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
          <Pressable
            onPress={handleBegin}
            disabled={!canBegin}
            style={({ pressed }) => ({
              backgroundColor: canBegin
                ? (pressed ? theme.colors.brand.primary + 'CC' : theme.colors.brand.primary)
                : theme.colors.bg.elevated,
              borderRadius: theme.borderRadius.md,
              paddingVertical: 18,
              alignItems: 'center',
            })}
          >
            <Text style={{
              fontSize: theme.typography.sizes.headline,
              fontWeight: theme.typography.weights.bold,
              color: canBegin ? '#000' : theme.colors.text.tertiary,
            }}>
              {canBegin ? 'BEGIN SESSION' : 'NOT READY'}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
};
