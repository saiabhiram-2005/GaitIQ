/**
 * BLEDiagnostics.ts — Logging and diagnostic service for BLE operations
 * =====================================================================
 * Every BLE operation in BLEService.ts must route through this service.
 * Captures what happened, when, and why it failed with enough context
 * to identify the failure point without needing a physical debugger.
 *
 * Usage:
 *   import { bleDiag } from './BLEDiagnostics';
 *   bleDiag.log({ level: 'info', phase: 'scan', device: 'knee', message: '...' });
 *   bleDiag.diagnose(); // returns human-readable fix suggestion
 */

export type BLELogLevel = 'info' | 'warn' | 'error' | 'success';

export type BLEPhase =
  | 'init'
  | 'permission'
  | 'scan'
  | 'connect'
  | 'discover'
  | 'notify'
  | 'data'
  | 'disconnect'
  | 'reconnect';

export type BLEDevice = 'knee' | 'vest' | 'system';

export interface BLELogEntry {
  timestamp: number;
  level: BLELogLevel;
  phase: BLEPhase;
  device: BLEDevice;
  message: string;
  detail?: string;
}

// ── Emoji map for console output ──────────────────────────────────────────────
const LEVEL_EMOJI: Record<BLELogLevel, string> = {
  info:    'ℹ️ ',
  warn:    '⚠️ ',
  error:   '❌',
  success: '✅',
};

// ── Phase display names ───────────────────────────────────────────────────────
const PHASE_LABEL: Record<BLEPhase, string> = {
  init:       'INIT',
  permission: 'PERM',
  scan:       'SCAN',
  connect:    'CONN',
  discover:   'DISC',
  notify:     'NOTI',
  data:       'DATA',
  disconnect: 'DISC',
  reconnect:  'RECON',
};

// ── BLEDiagnosticsService class ───────────────────────────────────────────────

class BLEDiagnosticsService {
  private logs: BLELogEntry[] = [];
  private readonly maxLogs = 200;

  /**
   * Add a timestamped log entry. Trims oldest entries when maxLogs is reached.
   * Also emits to console in __DEV__ mode with emoji prefix.
   */
  log(entry: Omit<BLELogEntry, 'timestamp'>): void {
    const stamped: BLELogEntry = { ...entry, timestamp: Date.now() };

    this.logs.push(stamped);
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(this.logs.length - this.maxLogs);
    }

    if (__DEV__) {
      const emoji = LEVEL_EMOJI[entry.level];
      const phase = PHASE_LABEL[entry.phase];
      const dev   = entry.device.toUpperCase().padEnd(6);
      const msg   = entry.detail
        ? `${entry.message} | ${entry.detail}`
        : entry.message;
      console.log(`[BLE][${phase}][${dev}] ${emoji} ${msg}`);
    }

    // Mirror to store for ConnectionStatusPanel live display
    try {
      // Lazy import to avoid circular deps at module load time
      const { useSessionStore } = require('../store/useSessionStore');
      useSessionStore.getState().appendConnectionLog(stamped);
    } catch {
      // Store may not be ready during init — silently ignore
    }
  }

  /** Return all log entries, newest last */
  getLogs(): BLELogEntry[] {
    return [...this.logs];
  }

  /** Return log entries for a specific device */
  getLogsForDevice(device: BLEDevice): BLELogEntry[] {
    return this.logs.filter(e => e.device === device || e.device === 'system');
  }

  /** Return the most recent error entry, or null */
  getLastError(): BLELogEntry | null {
    for (let i = this.logs.length - 1; i >= 0; i--) {
      if (this.logs[i].level === 'error') return this.logs[i];
    }
    return null;
  }

  /** Clear all accumulated logs */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Analyse the last 20 log entries for known failure patterns and
   * return a human-readable diagnosis with a concrete fix action.
   */
  diagnose(): string {
    const recent = this.logs.slice(-20);

    // ── Pattern: permission missing or denied ────────────────────────
    const permLogs = recent.filter(e => e.phase === 'permission');
    if (permLogs.length === 0 || permLogs.some(e => e.level === 'error')) {
      return (
        'Bluetooth permission not granted. Go to iPhone Settings → ' +
        'Privacy & Security → Bluetooth → enable for this app.'
      );
    }

    // ── Pattern: scan ran but neither device found ────────────────────
    const scanStarted = recent.some(e => e.phase === 'scan' && e.level === 'info');
    const kneeFound   = recent.some(e => e.phase === 'scan' && e.level === 'success' && e.device === 'knee');
    const vestFound   = recent.some(e => e.phase === 'scan' && e.level === 'success' && e.device === 'vest');
    const scanTimeout = recent.some(e => e.phase === 'scan' && e.level === 'warn');

    if (scanStarted && scanTimeout && !kneeFound && !vestFound) {
      return (
        'Device not found during scan. Ensure the ESP32 is powered on, ' +
        'within 2 metres, and advertising. Check device name is exactly ' +
        'INSOLE_KNEE or INSOLE_VEST in the firmware.'
      );
    }

    // ── Pattern: device found but connect failed ──────────────────────
    const connectErrors = recent.filter(e => e.phase === 'connect' && e.level === 'error');
    if (connectErrors.length > 0) {
      return (
        'Device found but connection was refused. The ESP32 may already ' +
        'be connected to another app (e.g. LightBlue). Power cycle the ' +
        'ESP32 and ensure no other BLE app is open.'
      );
    }

    // ── Pattern: connected but no notifications arriving ──────────────
    const connSuccess = recent.some(e => e.phase === 'connect' && e.level === 'success');
    const hasData     = recent.some(e => e.phase === 'data' && e.level === 'success');
    const notifyErr   = recent.some(e => e.phase === 'notify' && e.level === 'error');

    if (connSuccess && !hasData) {
      const uuidMsg =
        'Connected but no data received. Service or characteristic UUID ' +
        'mismatch. Verify UUIDs in firmware exactly match BLEService.ts.';
      if (notifyErr) return uuidMsg;
      return (
        'Connected but waiting for first data packet. The ESP32 only ' +
        'sends data when a heel strike is detected — try walking or ' +
        'tapping the IMU firmly to simulate a stride.'
      );
    }

    // ── Pattern: frequent disconnects ────────────────────────────────
    const disconnects = recent.filter(e => e.phase === 'disconnect');
    const reconnects  = recent.filter(e => e.phase === 'reconnect');
    if (disconnects.length >= 2 || reconnects.length >= 2) {
      return (
        'Unstable connection detected. The device may be out of range or ' +
        'experiencing BLE interference. Move the ESP32 closer and check ' +
        'that the battery / power supply is stable.'
      );
    }

    // ── Pattern: discover error ───────────────────────────────────────
    const discoverErr = recent.some(e => e.phase === 'discover' && e.level === 'error');
    if (discoverErr) {
      return (
        'Service discovery failed. The ESP32 connected but did not expose ' +
        'the expected GATT service. Re-flash the firmware and ensure ' +
        'NimBLE-Arduino ≥ 1.4.0 is installed in Arduino IDE.'
      );
    }

    // ── Default ───────────────────────────────────────────────────────
    if (this.logs.length === 0) {
      return 'No BLE activity yet. Tap "Rescan" or check DATA_MODE in useSimData.ts.';
    }

    return 'No specific failure pattern detected. Tap "View Full Log" below for the complete trace.';
  }

  /**
   * Export all logs as a formatted string suitable for sharing / copying.
   * Format per line: [HH:MM:SS.mmm] EMOJI [PHASE][DEVICE] message (detail?)
   */
  exportLogs(): string {
    if (this.logs.length === 0) return 'No BLE logs recorded yet.';

    const lines = this.logs.map(entry => {
      const d     = new Date(entry.timestamp);
      const hh    = d.getHours().toString().padStart(2, '0');
      const mm    = d.getMinutes().toString().padStart(2, '0');
      const ss    = d.getSeconds().toString().padStart(2, '0');
      const ms    = d.getMilliseconds().toString().padStart(3, '0');
      const emoji = LEVEL_EMOJI[entry.level];
      const phase = PHASE_LABEL[entry.phase];
      const dev   = entry.device.toUpperCase();
      const base  = `[${hh}:${mm}:${ss}.${ms}] ${emoji} [${phase}][${dev}] ${entry.message}`;
      return entry.detail ? `${base}\n  └─ ${entry.detail}` : base;
    });

    return lines.join('\n');
  }
}

// ── Singleton export ──────────────────────────────────────────────────────────
export const bleDiag = new BLEDiagnosticsService();
