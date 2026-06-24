/**
 * ConnectionStatusPanel.tsx — Comprehensive BLE connection status display
 * ========================================================================
 * Shows connection state, diagnostic timeline, device signal cards,
 * full log viewer, and contextual fix suggestions.
 *
 * Props:
 *   expanded   — show full panel (true) or compact summary row (false)
 *   onClose    — called when user closes the expanded panel
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, Pressable, ScrollView, Modal, Animated,
  ActivityIndicator, Clipboard, Dimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme';
import { useSessionStore, ConnectionPhase } from '../store/useSessionStore';
import { bleDiag } from '../services/BLEDiagnostics';
import type { BLELogEntry } from '../services/BLEDiagnostics';

const { width } = Dimensions.get('window');

// ─── Connection Timeline Steps ─────────────────────────────────────────────

interface TimelineStep {
  id: number;
  label: string;
  phases: ConnectionPhase[];   // which phases count as "this step completed"
  activePhases: ConnectionPhase[]; // which phases = "in progress here"
  errorPhases?: ConnectionPhase[];
}

const TIMELINE_STEPS: TimelineStep[] = [
  {
    id: 1, label: 'Bluetooth Permission',
    phases: ['permission_granted', 'initialising_ble', 'scanning', 'knee_found', 'vest_found', 'both_found',
             'connecting_knee', 'connecting_vest', 'discovering_services_knee', 'discovering_services_vest',
             'subscribing_knee', 'subscribing_vest', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['requesting_permission'],
    errorPhases: ['permission_denied'],
  },
  {
    id: 2, label: 'BLE Initialised',
    phases: ['scanning', 'knee_found', 'vest_found', 'both_found',
             'connecting_knee', 'connecting_vest', 'discovering_services_knee', 'discovering_services_vest',
             'subscribing_knee', 'subscribing_vest', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['initialising_ble'],
  },
  {
    id: 3, label: 'Scanning for Devices',
    phases: ['knee_found', 'vest_found', 'both_found',
             'connecting_knee', 'connecting_vest', 'discovering_services_knee', 'discovering_services_vest',
             'subscribing_knee', 'subscribing_vest', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['scanning'],
  },
  {
    id: 4, label: 'INSOLE_KNEE Found',
    phases: ['both_found', 'connecting_knee', 'connecting_vest',
             'discovering_services_knee', 'discovering_services_vest',
             'subscribing_knee', 'subscribing_vest', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['knee_found'],
  },
  {
    id: 5, label: 'INSOLE_VEST Found',
    phases: ['both_found', 'connecting_knee', 'connecting_vest',
             'discovering_services_knee', 'discovering_services_vest',
             'subscribing_knee', 'subscribing_vest', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['vest_found'],
  },
  {
    id: 6, label: 'Connecting to Knee',
    phases: ['discovering_services_knee', 'subscribing_knee', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['connecting_knee'],
    errorPhases: ['knee_disconnected'],
  },
  {
    id: 7, label: 'Connecting to Vest',
    phases: ['discovering_services_vest', 'subscribing_vest', 'vest_ready', 'fully_connected'],
    activePhases: ['connecting_vest'],
    errorPhases: ['vest_disconnected'],
  },
  {
    id: 8, label: 'Discovering Services',
    phases: ['subscribing_knee', 'subscribing_vest', 'knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['discovering_services_knee', 'discovering_services_vest'],
  },
  {
    id: 9, label: 'Subscribing to Data',
    phases: ['knee_ready', 'vest_ready', 'fully_connected'],
    activePhases: ['subscribing_knee', 'subscribing_vest'],
  },
  {
    id: 10, label: 'Ready',
    phases: ['fully_connected'],
    activePhases: ['knee_ready', 'vest_ready'],
  },
];

// ─── Helper: step state resolver ──────────────────────────────────────────

type StepState = 'completed' | 'active' | 'error' | 'pending';

const getStepState = (step: TimelineStep, phase: ConnectionPhase): StepState => {
  if (step.errorPhases?.includes(phase)) return 'error';
  if (phase === 'error') {
    // Mark any step that was active as error
    if (step.activePhases.includes(phase)) return 'error';
  }
  if (step.phases.includes(phase)) return 'completed';
  if (step.activePhases.includes(phase)) return 'active';
  return 'pending';
};

// ─── Helper: RSSI to signal quality ───────────────────────────────────────

const rssiToQuality = (rssi: number | null): { bars: number; label: string; color: string } => {
  if (rssi === null) return { bars: 0, label: '—', color: theme.colors.text.tertiary };
  if (rssi >= -60)   return { bars: 4, label: 'Excellent', color: theme.colors.semantic.success };
  if (rssi >= -75)   return { bars: 3, label: 'Good',      color: theme.colors.semantic.warning };
  if (rssi >= -90)   return { bars: 2, label: 'Fair',      color: '#FF9F0A' };
  return               { bars: 1, label: 'Poor',      color: theme.colors.semantic.danger };
};

// ─── Signal Bars Icon ─────────────────────────────────────────────────────

const SignalBars = ({ bars, color }: { bars: number; color: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
    {[1, 2, 3, 4].map(b => (
      <View
        key={b}
        style={{
          width: 4,
          height: 4 + b * 3,
          borderRadius: 1,
          backgroundColor: b <= bars ? color : theme.colors.bg.overlay,
        }}
      />
    ))}
  </View>
);

// ─── Last-data staleness display ──────────────────────────────────────────

const DataAge = ({ lastAt }: { lastAt: number | null }) => {
  const [age, setAge] = useState<string>('—');
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!lastAt) { setAge('—'); setStale(false); return; }
    const update = () => {
      const s = (Date.now() - lastAt) / 1000;
      setStale(s > 2);
      setAge(s < 1 ? '< 1s ago' : `${s.toFixed(1)}s ago`);
    };
    update();
    const t = setInterval(update, 250);
    return () => clearInterval(t);
  }, [lastAt]);

  return (
    <Text style={{ fontSize: theme.typography.sizes.caption2, color: stale ? theme.colors.semantic.danger : theme.colors.text.tertiary }}>
      Data: {age}
    </Text>
  );
};

// ─── Timeline Step Row ────────────────────────────────────────────────────

const TimelineStepRow = ({ step, phase, isLast }: { step: TimelineStep; phase: ConnectionPhase; isLast: boolean }) => {
  const state = getStepState(step, phase);
  const scaleAnim = useRef(new Animated.Value(state === 'completed' ? 1 : 0.8)).current;

  useEffect(() => {
    if (state === 'completed') {
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 200, friction: 10 }).start();
    }
  }, [state]);

  const dotColor = state === 'completed' ? theme.colors.semantic.success
    : state === 'active'    ? theme.colors.brand.primary
    : state === 'error'     ? theme.colors.semantic.danger
    : theme.colors.bg.overlay;

  const lineColor = state === 'completed' ? theme.colors.semantic.success : theme.colors.bg.separator;

  return (
    <View style={{ flexDirection: 'row' }}>
      {/* Dot + line column */}
      <View style={{ alignItems: 'center', width: 24 }}>
        <Animated.View style={{
          width: 16, height: 16, borderRadius: 8,
          backgroundColor: dotColor,
          alignItems: 'center', justifyContent: 'center',
          transform: [{ scale: scaleAnim }],
          borderWidth: state === 'pending' ? 1.5 : 0,
          borderColor: theme.colors.bg.separator,
        }}>
          {state === 'completed' && <Feather name="check" size={9} color="#000" />}
          {state === 'error'     && <Feather name="x"     size={9} color="#fff" />}
          {state === 'active'    && <ActivityIndicator size={8} color="#000" />}
        </Animated.View>
        {!isLast && (
          <View style={{ width: 2, flex: 1, backgroundColor: lineColor, marginVertical: 2 }} />
        )}
      </View>

      {/* Label */}
      <View style={{ flex: 1, paddingLeft: 10, paddingBottom: isLast ? 0 : 16 }}>
        <Text style={{
          fontSize: theme.typography.sizes.footnote,
          fontWeight: state === 'active' ? theme.typography.weights.semibold : theme.typography.weights.regular,
          color: state === 'pending' ? theme.colors.text.tertiary
            : state === 'error' ? theme.colors.semantic.danger
            : theme.colors.text.primary,
        }}>
          {step.label}
        </Text>
        {state === 'active' && (
          <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.brand.primary, marginTop: 2 }}>
            In progress...
          </Text>
        )}
        {state === 'error' && (
          <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.semantic.danger, marginTop: 2 }}>
            Failed — see Diagnostics below
          </Text>
        )}
      </View>
    </View>
  );
};

// ─── Device Card ──────────────────────────────────────────────────────────

const DeviceCard = ({
  label, icon, connected, rssi, lastAt,
}: {
  label: string; icon: keyof typeof Feather.glyphMap;
  connected: boolean; rssi: number | null; lastAt: number | null;
}) => {
  const quality = rssiToQuality(rssi);
  return (
    <View style={{
      flex: 1, backgroundColor: theme.colors.bg.elevated,
      borderRadius: theme.borderRadius.md, padding: 14,
      borderWidth: 1,
      borderColor: connected ? theme.colors.semantic.success + '40' : theme.colors.bg.separator,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Feather name={icon} size={16} color={connected ? theme.colors.semantic.success : theme.colors.text.tertiary} />
        <Text style={{ fontSize: theme.typography.sizes.caption1, fontWeight: theme.typography.weights.semibold, color: theme.colors.text.primary, marginLeft: 6, flex: 1 }}>
          {label}
        </Text>
        <View style={{ backgroundColor: (connected ? theme.colors.semantic.success : theme.colors.text.tertiary) + '20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
          <Text style={{ fontSize: 9, fontWeight: '700', color: connected ? theme.colors.semantic.success : theme.colors.text.tertiary }}>
            {connected ? 'LIVE' : 'OFF'}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <SignalBars bars={connected ? quality.bars : 0} color={quality.color} />
        <Text style={{ fontSize: theme.typography.sizes.caption2, color: quality.color }}>
          {rssi !== null && connected ? `${rssi}dBm` : '—'}
        </Text>
      </View>
      <Text style={{ fontSize: theme.typography.sizes.caption2, color: quality.color, marginTop: 2 }}>
        {connected ? quality.label : '—'}
      </Text>
      <View style={{ marginTop: 6 }}>
        <DataAge lastAt={connected ? lastAt : null} />
      </View>
    </View>
  );
};

// ─── Log Entry Row ─────────────────────────────────────────────────────────

const LogRow = ({ entry }: { entry: BLELogEntry }) => {
  const d  = new Date(entry.timestamp);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  const ss = d.getSeconds().toString().padStart(2, '0');
  const ms = d.getMilliseconds().toString().padStart(3, '0');
  const emoji = { info: 'ℹ️', warn: '⚠️', error: '❌', success: '✅' }[entry.level];
  const color  = entry.level === 'error' ? theme.colors.semantic.danger
    : entry.level === 'success' ? theme.colors.semantic.success
    : entry.level === 'warn'    ? theme.colors.semantic.warning
    : theme.colors.text.secondary;

  return (
    <View style={{ paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: theme.colors.bg.separator }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ fontSize: 10, color: theme.colors.text.quaternary, fontVariant: ['tabular-nums'], marginRight: 6 }}>
          {hh}:{mm}:{ss}.{ms}
        </Text>
        <Text style={{ fontSize: 10 }}>{emoji} </Text>
        <Text style={{ fontSize: theme.typography.sizes.caption2, color, flex: 1 }} numberOfLines={2}>
          [{entry.phase.toUpperCase()}][{entry.device.toUpperCase()}] {entry.message}
        </Text>
      </View>
      {entry.detail ? (
        <Text style={{ fontSize: 10, color: theme.colors.text.quaternary, marginTop: 2, paddingLeft: 16 }} numberOfLines={2}>
          └─ {entry.detail}
        </Text>
      ) : null}
    </View>
  );
};

// ─── Full Log Modal ───────────────────────────────────────────────────────

const LogModal = ({ visible, onClose, logs }: { visible: boolean; onClose: () => void; logs: BLELogEntry[] }) => {
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    Clipboard.setString(bleDiag.exportLogs());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.colors.bg.base, paddingTop: insets.top }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.bg.separator }}>
          <Text style={{ fontSize: theme.typography.sizes.headline, fontWeight: theme.typography.weights.bold, color: theme.colors.text.primary }}>
            BLE Diagnostic Log
          </Text>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Pressable onPress={handleCopy}>
              <Text style={{ fontSize: theme.typography.sizes.subhead, color: theme.colors.brand.primary }}>
                {copied ? '✓ Copied' : 'Copy'}
              </Text>
            </Pressable>
            <Pressable onPress={onClose}>
              <Feather name="x" size={22} color={theme.colors.text.tertiary} />
            </Pressable>
          </View>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 24 }}
        >
          {logs.length === 0 ? (
            <Text style={{ color: theme.colors.text.tertiary, textAlign: 'center', marginTop: 40 }}>
              No BLE logs recorded yet.{'\n'}Tap Rescan to start.
            </Text>
          ) : (
            [...logs].reverse().map((entry, i) => <LogRow key={i} entry={entry} />)
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

// ─── Main component ───────────────────────────────────────────────────────

interface ConnectionStatusPanelProps {
  expanded: boolean;
  onClose?: () => void;
}

export const ConnectionStatusPanel: React.FC<ConnectionStatusPanelProps> = ({ expanded, onClose }) => {
  const [logModalVisible, setLogModalVisible] = useState(false);

  const connectionPhase   = useSessionStore(state => state.connectionPhase);
  const kneeConnected     = useSessionStore(state => state.kneeConnected);
  const vestConnected     = useSessionStore(state => state.vestConnected);
  const kneeRssi          = useSessionStore(state => state.kneeRssi);
  const vestRssi          = useSessionStore(state => state.vestRssi);
  const kneeLastDataAt    = useSessionStore(state => state.kneeLastDataAt);
  const vestLastDataAt    = useSessionStore(state => state.vestLastDataAt);
  const connectionLog     = useSessionStore(state => state.connectionLog);
  const triggerRescan     = useSessionStore(state => state.triggerRescan);
  const lastError         = useSessionStore(state => state.lastConnectionError);

  const connectedCount = (kneeConnected ? 1 : 0) + (vestConnected ? 1 : 0);
  const isScanning     = connectionPhase === 'scanning';
  const isError        = connectionPhase === 'error';
  const isDisconnected = connectionPhase === 'knee_disconnected' || connectionPhase === 'vest_disconnected';

  // ── Overall status summary ─────────────────────────────────────────────
  const getStatusText = (): string => {
    if (connectionPhase === 'fully_connected') return '2/2 Devices Ready';
    if (kneeConnected && !vestConnected)       return '1/2 Devices Connected';
    if (!kneeConnected && vestConnected)       return '1/2 Devices Connected';
    if (isScanning)                            return 'Scanning...';
    if (isError)                               return 'Connection Error';
    if (connectionPhase === 'idle')            return 'Tap to Connect';
    return connectionPhase.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  const getStatusColor = (): string => {
    if (connectionPhase === 'fully_connected') return theme.colors.semantic.success;
    if (connectedCount === 1)                  return theme.colors.semantic.warning;
    if (isError || isDisconnected)             return theme.colors.semantic.danger;
    if (isScanning)                            return theme.colors.brand.primary;
    return theme.colors.text.tertiary;
  };

  const diagnosis = bleDiag.diagnose();

  // ── Pulse animation for scanning ────────────────────────────────────
  const scanPulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (isScanning) {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(scanPulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
          Animated.timing(scanPulse, { toValue: 1,   duration: 700, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    } else {
      scanPulse.setValue(1);
    }
  }, [isScanning]);

  // ── Collapsed view ─────────────────────────────────────────────────────
  if (!expanded) {
    return (
      <View style={{
        flexDirection: 'row', alignItems: 'center', padding: 14,
        backgroundColor: theme.colors.bg.elevated, borderRadius: theme.borderRadius.md,
      }}>
        {/* Device icons */}
        <View style={{ flexDirection: 'row', gap: 8, marginRight: 12 }}>
          <Animated.View style={{ opacity: kneeConnected ? 1 : (isScanning ? scanPulse : 0.4) }}>
            <Feather name="activity" size={18}
              color={kneeConnected ? theme.colors.semantic.success
                : isError ? theme.colors.semantic.danger
                : theme.colors.text.tertiary}
            />
          </Animated.View>
          <Animated.View style={{ opacity: vestConnected ? 1 : (isScanning ? scanPulse : 0.4) }}>
            <Feather name="shield" size={18}
              color={vestConnected ? theme.colors.semantic.success
                : isError ? theme.colors.semantic.danger
                : theme.colors.text.tertiary}
            />
          </Animated.View>
        </View>

        {/* Status text */}
        <Text style={{ flex: 1, fontSize: theme.typography.sizes.subhead, fontWeight: theme.typography.weights.semibold, color: getStatusColor() }}>
          {getStatusText()}
        </Text>

        {/* Chevron */}
        <Feather name="chevron-down" size={18} color={theme.colors.text.tertiary} />
      </View>
    );
  }

  // ── Expanded view ──────────────────────────────────────────────────────
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Text style={{ fontSize: theme.typography.sizes.title3, fontWeight: theme.typography.weights.bold, color: theme.colors.text.primary }}>
          Connection Status
        </Text>
        {onClose && (
          <Pressable onPress={onClose}>
            <Feather name="x" size={22} color={theme.colors.text.tertiary} />
          </Pressable>
        )}
      </View>

      {/* Section 1 — Connection Timeline */}
      <Text style={{ fontSize: theme.typography.sizes.caption1, fontWeight: '700', color: theme.colors.text.tertiary, letterSpacing: 1, marginBottom: 14 }}>
        CONNECTION TIMELINE
      </Text>
      <View style={{
        backgroundColor: theme.colors.bg.card, borderRadius: theme.borderRadius.md,
        padding: 16, marginBottom: 24,
      }}>
        {TIMELINE_STEPS.map((step, i) => (
          <TimelineStepRow key={step.id} step={step} phase={connectionPhase} isLast={i === TIMELINE_STEPS.length - 1} />
        ))}
      </View>

      {/* Section 2 — Device Cards */}
      <Text style={{ fontSize: theme.typography.sizes.caption1, fontWeight: '700', color: theme.colors.text.tertiary, letterSpacing: 1, marginBottom: 14 }}>
        DEVICES
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
        <DeviceCard label="INSOLE_KNEE" icon="activity" connected={kneeConnected} rssi={kneeRssi} lastAt={kneeLastDataAt} />
        <DeviceCard label="INSOLE_VEST" icon="shield" connected={vestConnected} rssi={vestRssi} lastAt={vestLastDataAt} />
      </View>

      {/* Section 3 — Diagnostics */}
      <Text style={{ fontSize: theme.typography.sizes.caption1, fontWeight: '700', color: theme.colors.text.tertiary, letterSpacing: 1, marginBottom: 14 }}>
        DIAGNOSTIC REPORT
      </Text>
      <View style={{
        backgroundColor: theme.colors.bg.card, borderRadius: theme.borderRadius.md,
        padding: 16, marginBottom: 16,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <Feather
            name={isError || isDisconnected ? 'alert-triangle' : 'info'}
            size={16}
            color={isError ? theme.colors.semantic.danger : theme.colors.semantic.info}
            style={{ marginRight: 10, marginTop: 1 }}
          />
          <Text style={{ flex: 1, fontSize: theme.typography.sizes.footnote, color: theme.colors.text.secondary, lineHeight: 20 }}>
            {diagnosis}
          </Text>
        </View>

        {lastError ? (
          <View style={{ marginTop: 12, padding: 10, backgroundColor: theme.colors.semantic.danger + '15', borderRadius: 8 }}>
            <Text style={{ fontSize: theme.typography.sizes.caption2, color: theme.colors.semantic.danger }}>
              Last error: {lastError}
            </Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => setLogModalVisible(true)}
          style={({ pressed }) => ({
            marginTop: 14, paddingVertical: 10,
            backgroundColor: pressed ? theme.colors.bg.overlay : theme.colors.bg.elevated,
            borderRadius: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8,
          })}
        >
          <Feather name="terminal" size={14} color={theme.colors.brand.primary} />
          <Text style={{ fontSize: theme.typography.sizes.footnote, fontWeight: theme.typography.weights.semibold, color: theme.colors.brand.primary }}>
            VIEW FULL LOG ({connectionLog.length})
          </Text>
        </Pressable>
      </View>

      {/* Retry / Switch buttons */}
      {(isError || isDisconnected || connectionPhase === 'idle') && (
        <Pressable
          onPress={triggerRescan}
          style={({ pressed }) => ({
            paddingVertical: 14, borderRadius: theme.borderRadius.md,
            backgroundColor: pressed ? theme.colors.semantic.danger + 'CC' : theme.colors.semantic.danger,
            alignItems: 'center', marginBottom: 10, flexDirection: 'row', justifyContent: 'center', gap: 8,
          })}
        >
          <Feather name="refresh-cw" size={16} color="#fff" />
          <Text style={{ fontSize: theme.typography.sizes.subhead, fontWeight: theme.typography.weights.semibold, color: '#fff' }}>
            RETRY CONNECTION
          </Text>
        </Pressable>
      )}

      {/* Full Log Modal */}
      <LogModal
        visible={logModalVisible}
        onClose={() => setLogModalVisible(false)}
        logs={connectionLog}
      />
    </ScrollView>
  );
};
