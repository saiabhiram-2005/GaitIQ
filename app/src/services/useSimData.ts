/**
 * useSimData.ts — Data ingestion hook (WebSocket simulation OR BLE hardware)
 * ============================================================================
 * Toggle DATA_MODE to switch between:
 *   'WEBSOCKET' — connects to the sim server at server/sim/index.js
 *   'BLE'       — connects to real ESP32-C3 hardware via react-native-ble-plx
 *
 * ─── DEVELOPER TOGGLE ────────────────────────────────────────────────────────
 */
let DATA_MODE = 'BLE' as string;
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { useSessionStore } from '../store/useSessionStore';
import BLEService, { KneeData, VestData } from './BLEService';
import { bleDiag } from './BLEDiagnostics';
import { mockStrides } from '../data/mockData';

// ─── WebSocket URL (auto-resolves Expo dev host) ──────────────────────────────
/**
 * In dev mode, Expo exposes its host IP via Constants.expoConfig.hostUri.
 * We extract the IP and build the WebSocket URL automatically — no more
 * hardcoding Mac IP addresses.
 *
 * In production, replace the fallback with your deployed server URL.
 */
const getWsUrl = (): string => {
  if (__DEV__) {
    // hostUri looks like "192.168.1.42:8081" — split off the port
    const host = Constants.expoConfig?.hostUri?.split(':').shift();
    if (host) return `ws://${host}:8080`;
  }
  // Android emulator loopback
  if (Platform.OS === 'android' && __DEV__) return 'ws://10.0.2.2:8080';
  return 'ws://localhost:8080'; // fallback / production placeholder
};

const WS_URL = getWsUrl();

// ─────────────────────────────────────────────────────────────────────────────

export const useSimData = () => {
  const ws = useRef<WebSocket | null>(null);
  const reconnectTimeout  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const MAX_WS_RECONNECTS = 20;

  const rescanTrigger = useSessionStore(state => state.rescanTrigger);

  // ── WEBSOCKET mode ─────────────────────────────────────────────────────

  const connectWebSocket = () => {
    bleDiag.log({
      level: 'info', phase: 'init', device: 'system',
      message: `WebSocket connecting to ${WS_URL} (attempt ${reconnectAttempts.current + 1})`,
    });
    useSessionStore.getState().updateConnectionPhase('initialising_ble');

    ws.current = new WebSocket(WS_URL);

    ws.current.onopen = () => {
      reconnectAttempts.current = 0;
      bleDiag.log({ level: 'success', phase: 'connect', device: 'system', message: `WebSocket connected to sim server at ${WS_URL}` });
      useSessionStore.getState().setSimConnected(true);
      useSessionStore.getState().setKneeConnected(true);
      useSessionStore.getState().setVestConnected(true);
      useSessionStore.getState().updateConnectionPhase('fully_connected');
    };

    ws.current.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        switch (msg.stream) {
          case 'fatigue':
            useSessionStore.getState().updateFatigue(msg.value);
            break;

          case 'knee': {
            const d = msg.data;
            useSessionStore.getState().updateKneeData({
              knee_flexion_deg:    d.knee_flexion_deg,
              knee_valgus_deg:     d.knee_valgus_deg,
              knee_impact_shock_g: d.knee_impact_shock_g,
              cadence_spm:         d.cadence_spm,
              stride_variability:  d.stride_variability,
            });
            if (d.fatigue_score !== undefined) {
              useSessionStore.getState().updateFatigue(d.fatigue_score);
            }
            break;
          }

          case 'vest': {
            const d = msg.data;
            useSessionStore.getState().updateVestData({
              forward_lean_deg:    d.forward_lean_deg,
              lateral_tilt_deg:    d.lateral_tilt_deg,
              vertical_bounce_g:   d.vertical_bounce_g,
              trunk_sway_rate_dps: d.trunk_sway_rate_dps,
              lean_variability:    d.lean_variability,
            });
            if (d.fatigue_score !== undefined) {
              useSessionStore.getState().updateFatigue(d.fatigue_score);
            }
            break;
          }

          case 'alert':
            useSessionStore.getState().addAlert(msg.data);
            break;

          default:
            break;
        }
      } catch (err) {
        bleDiag.log({ level: 'warn', phase: 'data', device: 'system', message: 'WebSocket message parse failed', detail: String(err) });
      }
    };

    ws.current.onclose = () => {
      useSessionStore.getState().setSimConnected(false);
      useSessionStore.getState().setKneeConnected(false);
      useSessionStore.getState().setVestConnected(false);
      useSessionStore.getState().updateConnectionPhase('error');

      if (reconnectAttempts.current < MAX_WS_RECONNECTS) {
        reconnectAttempts.current++;
        bleDiag.log({
          level: 'warn', phase: 'reconnect', device: 'system',
          message: `WebSocket closed — retrying in 5s (attempt ${reconnectAttempts.current}/${MAX_WS_RECONNECTS})`,
        });
        reconnectTimeout.current = setTimeout(connectWebSocket, 5000);
      } else {
        bleDiag.log({ level: 'error', phase: 'reconnect', device: 'system', message: 'WebSocket reconnect limit reached. Is the sim server running?' });
      }
    };

    ws.current.onerror = () => {
      bleDiag.log({ level: 'warn', phase: 'connect', device: 'system', message: 'WebSocket error (expected if sim server not running)' });
      ws.current?.close();
    };
  };

  // ── BLE mode ───────────────────────────────────────────────────────────

  const connectBLE = async () => {
    try {
      // Step 1: Initialise (checks BT is on)
      await BLEService.initialise();
    } catch (e: any) {
      useSessionStore.getState().setConnectionError(e.message);
      bleDiag.log({ level: 'error', phase: 'init', device: 'system', message: 'BLE initialise failed', detail: e.message });
      return;
    }

    // Step 2: Permissions
    const granted = await BLEService.requestPermissions();
    if (!granted) {
      useSessionStore.getState().setConnectionError('Bluetooth permission denied');
      return;
    }

    // Step 3: Scan — callbacks fire when devices are discovered
    const onKneeFound = async (device: any) => {
      try {
        await BLEService.connectKnee(device, (data: KneeData) => {
          useSessionStore.getState().updateKneeData({
            knee_flexion_deg:    data.knee_flexion_deg,
            knee_valgus_deg:     data.knee_valgus_deg,
            knee_impact_shock_g: data.knee_impact_shock_g,
            cadence_spm:         data.cadence_spm,
            stride_variability:  data.stride_variability,
          });
        });
      } catch (e: any) {
        useSessionStore.getState().setConnectionError(e.message);
      }
    };

    const onVestFound = async (device: any) => {
      try {
        await BLEService.connectVest(device, (data: VestData) => {
          useSessionStore.getState().updateVestData({
            forward_lean_deg:    data.forward_lean_deg,
            lateral_tilt_deg:    data.lateral_tilt_deg,
            vertical_bounce_g:   data.vertical_bounce_g,
            trunk_sway_rate_dps: data.trunk_sway_rate_dps,
            lean_variability:    data.lean_variability,
          });
        });
      } catch (e: any) {
        useSessionStore.getState().setConnectionError(e.message);
      }
    };

    // Runs for 15 seconds (longer than before) then resolves
    await BLEService.startScan(onKneeFound, onVestFound, 15000);
  };

  // ── Lifecycle ──────────────────────────────────────────────────────────

  const demoMode = useSessionStore(state => state.demoMode);
  const activeSession = useSessionStore(state => state.activeSession);

  // Demo mode local simulation
  useEffect(() => {
    if (!demoMode || !activeSession) return;
    
    let index = 0;
    const interval = setInterval(() => {
      const mock = mockStrides[index % mockStrides.length];
      
      useSessionStore.getState().updateKneeData({
        knee_flexion_deg: mock.kneeFlexion,
        knee_valgus_deg: mock.kneeValgus,
        knee_impact_shock_g: mock.kneeImpactShock,
        cadence_spm: mock.cadence,
        stride_variability: mock.strideVariability,
      });

      useSessionStore.getState().updateVestData({
        forward_lean_deg: mock.forwardLean,
        lateral_tilt_deg: mock.lateralTilt,
        vertical_bounce_g: mock.verticalBounce,
        trunk_sway_rate_dps: mock.trunkSwayRate,
        lean_variability: mock.leanVariability,
      });
      
      useSessionStore.getState().updateFatigue(mock.fatigueScore);

      index++;
    }, 1000); // New stride every second

    return () => clearInterval(interval);
  }, [demoMode, activeSession]);

  useEffect(() => {
    if (demoMode) return; // Don't connect BLE/WS in demo mode

    if (DATA_MODE === 'WEBSOCKET') {
      connectWebSocket();
    } else {
      connectBLE();
    }

    return () => {
      if (DATA_MODE === 'WEBSOCKET') {
        if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
        reconnectAttempts.current = MAX_WS_RECONNECTS; // stop auto-reconnect
        if (ws.current) ws.current.close();
      } else {
        BLEService.disconnect();
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rescanTrigger, demoMode]);

  // ── Commands (WebSocket only) ──────────────────────────────────────────

  const sendCommand = (command: string, value?: any) => {
    if (DATA_MODE !== 'WEBSOCKET') return;
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ command, value }));
    }
  };

  return { sendCommand };
};
