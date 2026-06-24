/**
 * useSessionStore.ts — Zustand global state for the running session
 * =================================================================
 * Holds all sensor data from the knee IMU and chest vest IMU,
 * computed metrics, session lifecycle state, and BLE connection state.
 *
 * Data sources:
 *   - Knee module BLE (or WebSocket sim): KneeData fields
 *   - Chest vest BLE  (or WebSocket sim): VestData fields
 *   - Computed locally: fatigueScore, gsiScore
 *
 * The store is populated by useSimData.ts (WebSocket mode)
 * or BLEService.ts callbacks (BLE mode).
 */

import { create } from 'zustand';
import { StrideData, mockStrides, mockAlerts, Alert } from '../data/mockData';
import type { BLELogEntry } from '../services/BLEDiagnostics';

// ─── Connection Phase type ─────────────────────────────────────────────────

/**
 * Full BLE connection state machine.
 * Transitions are driven by BLEService.ts and reflected in ConnectionStatusPanel.
 */
export type ConnectionPhase =
  | 'idle'
  | 'requesting_permission'
  | 'permission_granted'
  | 'permission_denied'
  | 'initialising_ble'
  | 'scanning'
  | 'knee_found'
  | 'vest_found'
  | 'both_found'
  | 'connecting_knee'
  | 'connecting_vest'
  | 'discovering_services_knee'
  | 'discovering_services_vest'
  | 'subscribing_knee'
  | 'subscribing_vest'
  | 'knee_ready'
  | 'vest_ready'
  | 'fully_connected'
  | 'knee_disconnected'
  | 'vest_disconnected'
  | 'error';

// ─── Packet type interfaces ────────────────────────────────────────────────

/**
 * Knee BLE packet fields — mirrors firmware knee_firmware.ino and BLEService.ts
 */
export interface KneeData {
  /** Madgwick pitch at heel strike — knee flexion angle (degrees) */
  knee_flexion_deg: number;
  /** Madgwick roll at heel strike — knee valgus angle (degrees, positive = valgus) */
  knee_valgus_deg: number;
  /** Peak accel magnitude at heel strike (g) */
  knee_impact_shock_g: number;
  /** Strides per minute */
  cadence_spm: number;
  /** Rolling std of last 10 stride intervals (seconds) */
  stride_variability: number;
}

/**
 * Vest BLE packet fields — mirrors firmware vest_firmware.ino and BLEService.ts
 */
export interface VestData {
  /** Pitch minus zero-reference — forward lean (degrees, positive = forward) */
  forward_lean_deg: number;
  /** abs(roll - zero_ref) — lateral tilt magnitude (degrees, always ≥ 0) */
  lateral_tilt_deg: number;
  /** Peak-to-peak accel-Z over last 10 samples (g) */
  vertical_bounce_g: number;
  /** Gyro-Y magnitude — lateral angular velocity (deg/s) */
  trunk_sway_rate_dps: number;
  /** Std of pitch over last 20 samples (degrees) */
  lean_variability: number;
}

// ─── Store interface ───────────────────────────────────────────────────────

interface SessionState {
  // ── Session lifecycle ──────────────────────────────────────────────
  activeSession: boolean;
  sessionStartTime: Date | null;

  // ── Knee IMU data (from INSOLE_KNEE) ──────────────────────────────
  /** Knee flexion angle at heel strike (degrees). ~162° = normal, decreases with fatigue */
  kneeFlexion: number;
  /** Knee valgus angle at heel strike (degrees). >6° = warning */
  kneeValgus: number;
  /** Peak acceleration magnitude at heel strike (g). >8g = stress fracture risk */
  kneeImpactShock: number;
  /** Strides per minute. ~170 spm = elite fresh, decreases with fatigue */
  cadence: number;
  /** Rolling std of stride intervals (seconds). Increases with fatigue */
  strideVariability: number;

  // ── Vest IMU data (from INSOLE_VEST) ──────────────────────────────
  /** Trunk forward lean relative to standing reference (degrees). 5–10° = elite */
  forwardLean: number;
  /** Lateral trunk tilt magnitude (degrees, always ≥ 0) */
  lateralTilt: number;
  /** Vertical bounce amplitude (g peak-to-peak). ~0.8g normal */
  verticalBounce: number;
  /** Trunk lateral sway rate (deg/s). Increases with fatigue */
  trunkSwayRate: number;
  /** Std of forward lean angle (degrees). Increases with fatigue */
  leanVariability: number;

  // ── Computed metrics ───────────────────────────────────────────────
  /** LSTM fatigue score 0.0 (fresh) → 1.0 (high injury risk) */
  fatigueScore: number;
  /** Gait Symmetry Index: 1.0 = perfect, <0.85 = clinically significant asymmetry */
  gsiScore: number;

  // ── BLE connection state ───────────────────────────────────────────
  simConnected: boolean;
  kneeConnected: boolean;
  vestConnected: boolean;
  rescanTrigger: number;
  isScanning: boolean;
  demoMode: boolean;

  /** Current phase in the BLE connection state machine */
  connectionPhase: ConnectionPhase;
  /** Last timestamp when connectionPhase changed (ms since epoch) */
  connectionPhaseTimestamp: number;
  /** Ring buffer of BLE log entries (last 200) for live display */
  connectionLog: BLELogEntry[];
  /** Human-readable description of the last connection error */
  lastConnectionError: string | null;

  /** RSSI signal strength for knee device (dBm) */
  kneeRssi: number | null;
  /** RSSI signal strength for vest device (dBm) */
  vestRssi: number | null;
  /** Timestamp of last knee data packet received */
  kneeLastDataAt: number | null;
  /** Timestamp of last vest data packet received */
  vestLastDataAt: number | null;

  // ── Historical data and alerts ─────────────────────────────────────
  strideHistory: StrideData[];
  alerts: Alert[];

  // ── Actions ───────────────────────────────────────────────────────
  startSession:   () => void;
  stopSession:    () => void;

  /** Update all knee sensor fields at once */
  updateKneeData: (data: Partial<KneeData>) => void;
  /** Update all vest sensor fields at once */
  updateVestData: (data: Partial<VestData>) => void;
  /** Update the fatigue score (called from sim server or ML inference) */
  updateFatigue:  (score: number) => void;

  setSimConnected:    (v: boolean) => void;
  setKneeConnected:   (v: boolean) => void;
  setVestConnected:   (v: boolean) => void;
  triggerRescan:      () => void;
  setIsScanning:      (v: boolean) => void;
  setDemoMode:        (v: boolean) => void;

  /** Advance the BLE connection state machine to a new phase */
  updateConnectionPhase: (phase: ConnectionPhase) => void;
  /** Append a BLE log entry (called from bleDiag) */
  appendConnectionLog: (entry: BLELogEntry) => void;
  /** Set the last connection error message */
  setConnectionError: (msg: string | null) => void;
  /** Set scan-time RSSI for knee device */
  setKneeRssi: (rssi: number) => void;
  /** Set scan-time RSSI for vest device */
  setVestRssi: (rssi: number) => void;

  addAlert:    (alert: Alert) => void;
  clearAlerts: () => void;
  reset:       () => void;
}

const initialState = {
  activeSession:    false,
  sessionStartTime: null as Date | null,
  kneeFlexion:       0,
  kneeValgus:        0,
  kneeImpactShock:   0,
  cadence:           0,
  strideVariability: 0,
  forwardLean:     0,
  lateralTilt:     0,
  verticalBounce:  0,
  trunkSwayRate:   0,
  leanVariability: 0,
  fatigueScore: 0,
  gsiScore:     1.0,
  simConnected:   false,
  kneeConnected:  false,
  vestConnected:  false,
  rescanTrigger:  0,
  isScanning:     false,
  demoMode:       false,
  connectionPhase:          'idle' as ConnectionPhase,
  connectionPhaseTimestamp: Date.now(),
  connectionLog:            [] as BLELogEntry[],
  lastConnectionError:      null as string | null,
  kneeRssi:        null as number | null,
  vestRssi:        null as number | null,
  kneeLastDataAt:  null as number | null,
  vestLastDataAt:  null as number | null,
  strideHistory: mockStrides,
  alerts:        mockAlerts,
};

// ─── Store implementation ─────────────────────────────────────────────────

export const useSessionStore = create<SessionState>((set) => ({
  ...initialState,

  // ── Action implementations ─────────────────────────────────────────

  startSession: () => set({ activeSession: true, sessionStartTime: new Date(), strideHistory: [] }),
  stopSession:  () => set({ activeSession: false, sessionStartTime: null }),

  updateKneeData: (data) => set((state) => {
    const kneeFlexion = data.knee_flexion_deg ?? state.kneeFlexion;
    const kneeValgus = data.knee_valgus_deg ?? state.kneeValgus;
    const kneeImpactShock = data.knee_impact_shock_g ?? state.kneeImpactShock;
    const cadence = data.cadence_spm ?? state.cadence;
    const strideVariability = data.stride_variability ?? state.strideVariability;

    const nextState: Partial<SessionState> = {
      kneeFlexion, kneeValgus, kneeImpactShock, cadence, strideVariability,
      kneeLastDataAt: Date.now(),
    };

    if (state.activeSession) {
      const newStride: StrideData = {
        timestamp: Date.now(),
        kneeFlexion, kneeValgus, kneeImpactShock, cadence, strideVariability,
        forwardLean: state.forwardLean,
        lateralTilt: state.lateralTilt,
        verticalBounce: state.verticalBounce,
        trunkSwayRate: state.trunkSwayRate,
        leanVariability: state.leanVariability,
        fatigueScore: state.fatigueScore,
        gsiScore: state.gsiScore,
      };
      nextState.strideHistory = [...state.strideHistory, newStride];
    }

    return nextState;
  }),

  updateVestData: (data) => set((state) => ({
    forwardLean:     data.forward_lean_deg    ?? state.forwardLean,
    lateralTilt:     data.lateral_tilt_deg    ?? state.lateralTilt,
    verticalBounce:  data.vertical_bounce_g   ?? state.verticalBounce,
    trunkSwayRate:   data.trunk_sway_rate_dps ?? state.trunkSwayRate,
    leanVariability: data.lean_variability    ?? state.leanVariability,
    vestLastDataAt:  Date.now(),
  })),

  updateFatigue: (score) => set({ fatigueScore: score }),

  setSimConnected:  (v) => set({ simConnected: v }),
  setKneeConnected: (v) => set({ kneeConnected: v }),
  setVestConnected: (v) => set({ vestConnected: v }),

  triggerRescan: () => set((state) => ({
    rescanTrigger:    state.rescanTrigger + 1,
    simConnected:     false,
    kneeConnected:    false,
    vestConnected:    false,
    connectionPhase:  'idle',
    lastConnectionError: null,
  })),

  setIsScanning: (v) => set({ isScanning: v }),
  setDemoMode:   (v) => set({ demoMode: v }),

  updateConnectionPhase: (phase) => set({
    connectionPhase:          phase,
    connectionPhaseTimestamp: Date.now(),
    // Keep isScanning in sync
    isScanning: phase === 'scanning',
    // Update error message on error phase
    lastConnectionError: phase === 'error'
      ? useSessionStore.getState().lastConnectionError
      : null,
  }),

  appendConnectionLog: (entry) => set((state) => {
    const logs = [...state.connectionLog, entry];
    // Trim to 200 entries
    return { connectionLog: logs.length > 200 ? logs.slice(logs.length - 200) : logs };
  }),

  setConnectionError: (msg) => set({ lastConnectionError: msg }),
  setKneeRssi: (rssi) => set({ kneeRssi: rssi }),
  setVestRssi: (rssi) => set({ vestRssi: rssi }),

  addAlert:    (alert) => set((state) => ({ alerts: [alert, ...state.alerts] })),
  clearAlerts: () => set({ alerts: [] }),
  reset:       () => set(initialState),
}));
