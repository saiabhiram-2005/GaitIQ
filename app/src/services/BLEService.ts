/**
 * BLEService.ts — Singleton BLE manager with full diagnostic instrumentation
 * ==========================================================================
 * Manages simultaneous BLE connections to both ESP32-C3 devices:
 *   - "INSOLE_KNEE" (knee module, MPU-6050 at knee)
 *   - "INSOLE_VEST" (chest vest, MPU-6050 on upper chest)
 *
 * Every BLE operation:
 *   1. Logs entry at start via bleDiag.log()
 *   2. Logs success or failure at end
 *   3. Calls store.updateConnectionPhase() with current phase
 *   4. Never fails silently — all errors are logged and propagated
 *
 * Connection state machine: see ConnectionPhase type in useSessionStore.ts
 */

import { BleManager, Device, Characteristic, BleError, State } from 'react-native-ble-plx';
import { Platform, PermissionsAndroid } from 'react-native';
import { Buffer } from 'buffer';
import { bleDiag } from './BLEDiagnostics';
import { useSessionStore } from '../store/useSessionStore';

// ─── Packet type interfaces ────────────────────────────────────────────────

/**
 * Decoded knee BLE packet (28 bytes, little-endian).
 * Packet layout must match firmware knee_firmware.ino exactly.
 *
 * [0-3]   knee_flexion_deg    float32 LE
 * [4-7]   knee_valgus_deg     float32 LE
 * [8-11]  knee_impact_shock_g float32 LE
 * [12-15] cadence_spm         float32 LE
 * [16-19] stride_variability  float32 LE
 * [20-23] stride_index        uint32  LE
 * [24-27] timestamp_ms        uint32  LE
 */
export interface KneeData {
  knee_flexion_deg:    number;
  knee_valgus_deg:     number;
  knee_impact_shock_g: number;
  cadence_spm:         number;
  stride_variability:  number;
  stride_index:        number;
  timestamp_ms:        number;
}

/**
 * Decoded vest BLE packet (24 bytes, little-endian).
 * Packet layout must match firmware vest_firmware.ino exactly.
 *
 * [0-3]   forward_lean_deg    float32 LE
 * [4-7]   lateral_tilt_deg    float32 LE
 * [8-11]  vertical_bounce_g   float32 LE
 * [12-15] trunk_sway_rate_dps float32 LE
 * [16-19] lean_variability    float32 LE
 * [20-23] timestamp_ms        uint32  LE
 */
export interface VestData {
  forward_lean_deg:    number;
  lateral_tilt_deg:    number;
  vertical_bounce_g:   number;
  trunk_sway_rate_dps: number;
  lean_variability:    number;
  timestamp_ms:        number;
}

// ─── BLEService class ─────────────────────────────────────────────────────

class BLEService {
  private _manager: BleManager | null = null;
  private kneeDevice: Device | null = null;
  private vestDevice: Device | null = null;
  private kneeRssi: number | null = null;
  private vestRssi: number | null = null;
  private scanTimeoutHandle: ReturnType<typeof setTimeout> | null = null;
  private onKneeDataCallback: ((data: KneeData) => void) | null = null;
  private onVestDataCallback:  ((data: VestData)  => void) | null = null;

  // Packet counters for sampling noisy data logs
  private kneePacketCount = 0;
  private vestPacketCount = 0;

  private readonly RECONNECT_DELAY_MS = 3000;
  private readonly MAX_RECONNECT_ATTEMPTS = 3;

  // ── UUIDs — must match firmware exactly ─────────────────────────────────
  // Knee module: NUS-style UUIDs (Nordic UART-like custom service)
  static readonly KNEE_SERVICE = '6E400001-B5A3-F393-E0A9-E50E24DCCA9E';
  static readonly KNEE_CHAR    = '6E400003-B5A3-F393-E0A9-E50E24DCCA9E';

  // Chest vest: custom UUIDs
  static readonly VEST_SERVICE = '12345678-1234-1234-1234-123456789ABC';
  static readonly VEST_CHAR    = '12345678-1234-1234-1234-123456789ABD';

  // BLE advertisement names — checked against both device.name and device.localName
  static readonly KNEE_NAME = 'INSOLE_KNEE';
  static readonly VEST_NAME = 'INSOLE_VEST';

  // Lazy-initialize BleManager so standard Expo Go doesn't crash in WS mode
  private get manager(): BleManager {
    if (!this._manager) {
      this._manager = new BleManager();
    }
    return this._manager;
  }

  // ── Helper: phase update ─────────────────────────────────────────────────

  private setPhase(phase: import('../store/useSessionStore').ConnectionPhase): void {
    useSessionStore.getState().updateConnectionPhase(phase);
  }

  // ── Helper: device name matching ─────────────────────────────────────────
  // Checks both device.name (Complete Local Name) and device.localName (GAP Local Name)
  // because different firmware versions may set either field.

  private getDeviceName(device: Device): string {
    return device.name ?? device.localName ?? '';
  }

  private matchesKnee(device: Device): boolean {
    const n = this.getDeviceName(device);
    const l = device.localName ?? '';
    return n === BLEService.KNEE_NAME || l === BLEService.KNEE_NAME;
  }

  private matchesVest(device: Device): boolean {
    const n = this.getDeviceName(device);
    const l = device.localName ?? '';
    return n === BLEService.VEST_NAME || l === BLEService.VEST_NAME;
  }

  // ── Initialise ──────────────────────────────────────────────────────────

  /**
   * Check that Bluetooth is available and powered on.
   * Must be called before requestPermissions().
   * Throws if BT is off or unavailable.
   */
  async initialise(): Promise<void> {
    bleDiag.log({
      level: 'info', phase: 'init', device: 'system',
      message: 'BLE Manager initialising — waiting for Bluetooth state',
    });
    this.setPhase('initialising_ble');

    return new Promise((resolve, reject) => {
      const subscription = this.manager.onStateChange((state) => {
        bleDiag.log({
          level: 'info', phase: 'init', device: 'system',
          message: `BLE state changed: ${state}`,
        });

        if (state === State.PoweredOn) {
          subscription.remove();
          bleDiag.log({
            level: 'success', phase: 'init', device: 'system',
            message: 'Bluetooth powered ON and ready',
          });
          resolve();
        } else if (
          state === State.PoweredOff ||
          state === State.Unauthorized ||
          state === State.Unsupported
        ) {
          subscription.remove();
          const msg = state === State.PoweredOff
            ? 'Bluetooth is off. Enable Bluetooth in iOS Settings.'
            : state === State.Unauthorized
            ? 'Bluetooth permission denied. Enable in Settings → Privacy → Bluetooth.'
            : 'BLE not supported on this device.';

          bleDiag.log({ level: 'error', phase: 'init', device: 'system', message: msg, detail: state });
          this.setPhase('error');
          reject(new Error(msg));
        }
      }, true); // emit current state immediately
    });
  }

  // ── Permission request ──────────────────────────────────────────────────

  /**
   * Request Bluetooth permissions.
   * iOS: handled via Info.plist + BleManager state check (done in initialise).
   * Android 12+: requests BLUETOOTH_SCAN + BLUETOOTH_CONNECT.
   * Android <12:  requests ACCESS_FINE_LOCATION.
   */
  async requestPermissions(): Promise<boolean> {
    bleDiag.log({
      level: 'info', phase: 'permission', device: 'system',
      message: `Requesting BLE permissions (platform: ${Platform.OS})`,
    });
    this.setPhase('requesting_permission');

    if (Platform.OS === 'ios') {
      // On iOS, permissions are handled via initialise() / Info.plist.
      // If we got here, BT is powered on = permission was granted.
      bleDiag.log({
        level: 'success', phase: 'permission', device: 'system',
        message: 'iOS Bluetooth permission granted (system dialog auto-handled)',
      });
      this.setPhase('permission_granted');
      return true;
    }

    // Android
    const androidVersion = typeof Platform.Version === 'string'
      ? parseInt(Platform.Version, 10)
      : Platform.Version;

    try {
      let granted = false;
      if (androidVersion >= 31) {
        const results = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        granted = Object.values(results).every(r => r === PermissionsAndroid.RESULTS.GRANTED);
      } else {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        granted = result === PermissionsAndroid.RESULTS.GRANTED;
      }

      if (granted) {
        bleDiag.log({ level: 'success', phase: 'permission', device: 'system', message: 'Android BLE permissions granted' });
        this.setPhase('permission_granted');
      } else {
        bleDiag.log({ level: 'error', phase: 'permission', device: 'system', message: 'Android BLE permissions denied' });
        this.setPhase('permission_denied');
      }
      return granted;
    } catch (e: any) {
      bleDiag.log({ level: 'error', phase: 'permission', device: 'system', message: 'Permission request threw', detail: e.message });
      this.setPhase('permission_denied');
      return false;
    }
  }

  // ── Scanning ─────────────────────────────────────────────────────────────

  /**
   * Scan for INSOLE_KNEE and INSOLE_VEST simultaneously.
   * Matches on both device.name and device.localName for firmware compatibility.
   * Calls the appropriate callback when each device is found.
   * Stops automatically after timeoutMs or when both devices are found.
   */
  async startScan(
    onKneeFound: (device: Device) => void,
    onVestFound:  (device: Device) => void,
    timeoutMs: number = 15000
  ): Promise<void> {
    bleDiag.log({
      level: 'info', phase: 'scan', device: 'system',
      message: `Scan started — looking for INSOLE_KNEE and INSOLE_VEST`,
      detail: `Timeout: ${timeoutMs}ms`,
    });
    this.setPhase('scanning');

    return new Promise((resolve) => {
      let kneeFound = false;
      let vestFound  = false;

      const stopScan = () => {
        this.manager.stopDeviceScan();
        if (this.scanTimeoutHandle) {
          clearTimeout(this.scanTimeoutHandle);
          this.scanTimeoutHandle = null;
        }
        resolve();
      };

      this.scanTimeoutHandle = setTimeout(() => {
        if (!kneeFound) {
          bleDiag.log({
            level: 'error', phase: 'scan', device: 'knee',
            message: `INSOLE_KNEE not found after ${timeoutMs}ms scan`,
            detail: 'Ensure device is powered on, within 2m, and advertising correctly',
          });
        }
        if (!vestFound) {
          bleDiag.log({
            level: 'warn', phase: 'scan', device: 'vest',
            message: `INSOLE_VEST not found after ${timeoutMs}ms scan (expected for Phase 1 MVP with 1 device)`,
          });
        }
        bleDiag.log({ level: 'warn', phase: 'scan', device: 'system', message: 'Scan timed out' });
        stopScan();
      }, timeoutMs);

      this.manager.startDeviceScan(
        null,
        { allowDuplicates: false },
        (error: BleError | null, device: Device | null) => {
          if (error) {
            bleDiag.log({
              level: 'error', phase: 'scan', device: 'system',
              message: 'Scan error', detail: error.message,
            });
            this.setPhase('error');
            stopScan();
            return;
          }

          if (!device) return;

          const deviceName = this.getDeviceName(device);
          const localName  = device.localName ?? '';
          const rssi       = device.rssi ?? null;

          // Log every named device to help diagnose name mismatches
          if (deviceName || localName) {
            bleDiag.log({
              level: 'info', phase: 'scan', device: 'system',
              message: `Seen: "${deviceName}" (localName: "${localName}")`,
              detail: `RSSI: ${rssi}dBm  id: ${device.id}`,
            });
          }

          if (!kneeFound && this.matchesKnee(device)) {
            kneeFound = true;
            this.kneeRssi = rssi;
            bleDiag.log({
              level: 'success', phase: 'scan', device: 'knee',
              message: `INSOLE_KNEE found`,
              detail: `RSSI: ${rssi}dBm  id: ${device.id}`,
            });
            this.setPhase('knee_found');
            useSessionStore.getState().setKneeRssi(rssi ?? 0);
            onKneeFound(device);
          }

          if (!vestFound && this.matchesVest(device)) {
            vestFound = true;
            this.vestRssi = rssi;
            bleDiag.log({
              level: 'success', phase: 'scan', device: 'vest',
              message: `INSOLE_VEST found`,
              detail: `RSSI: ${rssi}dBm  id: ${device.id}`,
            });
            this.setPhase('vest_found');
            useSessionStore.getState().setVestRssi(rssi ?? 0);
            onVestFound(device);
          }

          if (kneeFound && vestFound) {
            bleDiag.log({ level: 'success', phase: 'scan', device: 'system', message: 'Both devices found — stopping scan early' });
            this.setPhase('both_found');
            stopScan();
          }
        }
      );
    });
  }

  // ── Knee connection ──────────────────────────────────────────────────────

  /**
   * Connect to INSOLE_KNEE, discover services, and subscribe to notifications.
   * Retries up to MAX_RECONNECT_ATTEMPTS times on unexpected disconnect.
   */
  async connectKnee(
    device: Device,
    onData: (data: KneeData) => void,
    attempt: number = 1
  ): Promise<void> {
    this.onKneeDataCallback = onData;

    bleDiag.log({
      level: 'info', phase: 'connect', device: 'knee',
      message: `Attempting connection to INSOLE_KNEE (attempt ${attempt}/${this.MAX_RECONNECT_ATTEMPTS})`,
    });
    this.setPhase('connecting_knee');

    try {
      const connected = await device.connect({ timeout: 10000 });
      this.kneeDevice = connected;

      bleDiag.log({
        level: 'success', phase: 'connect', device: 'knee',
        message: 'INSOLE_KNEE GATT connected',
        detail: `id: ${connected.id}  RSSI: ${this.kneeRssi}dBm`,
      });

      // Discover services
      bleDiag.log({ level: 'info', phase: 'discover', device: 'knee', message: 'Discovering services and characteristics...' });
      this.setPhase('discovering_services_knee');

      await connected.discoverAllServicesAndCharacteristics();

      // Verify expected service is present
      const services = await connected.services();
      const serviceUUIDs = services.map(s => s.uuid.toUpperCase());
      bleDiag.log({
        level: 'info', phase: 'discover', device: 'knee',
        message: `Services found: ${serviceUUIDs.length}`,
        detail: serviceUUIDs.join(', '),
      });

      const kneeServiceNormalised = BLEService.KNEE_SERVICE.toUpperCase();
      const hasKneeService = serviceUUIDs.some(u =>
        u === kneeServiceNormalised || u.includes(kneeServiceNormalised.replace(/-/g, ''))
      );

      if (!hasKneeService) {
        bleDiag.log({
          level: 'error', phase: 'discover', device: 'knee',
          message: `Expected service UUID not found on device`,
          detail: `Expected: ${BLEService.KNEE_SERVICE}  Found: ${serviceUUIDs.join(', ')}`,
        });
        // Continue anyway — monitorCharacteristicForService will fail explicitly
      }

      // Subscribe to notifications
      bleDiag.log({ level: 'info', phase: 'notify', device: 'knee', message: 'Subscribing to knee characteristic notifications...' });
      this.setPhase('subscribing_knee');

      connected.monitorCharacteristicForService(
        BLEService.KNEE_SERVICE,
        BLEService.KNEE_CHAR,
        (error: BleError | null, characteristic: Characteristic | null) => {
          if (error) {
            // Ignore disconnect-induced errors that fire after intentional cancel
            if (error.errorCode === 2 /* DeviceDisconnected */ || error.message?.includes('disconnected')) return;
            bleDiag.log({
              level: 'error', phase: 'notify', device: 'knee',
              message: 'Knee notification error', detail: error.message,
            });
            return;
          }

          if (!characteristic?.value) return;

          try {
            const parsed = this.parseKneePacket(characteristic.value);
            this.kneePacketCount++;

            // Log only first packet and every 50th to avoid noise
            if (this.kneePacketCount === 1) {
              bleDiag.log({
                level: 'success', phase: 'data', device: 'knee',
                message: 'First data packet received from INSOLE_KNEE',
                detail: `cadence: ${parsed.cadence_spm.toFixed(1)}spm  flexion: ${parsed.knee_flexion_deg.toFixed(1)}°`,
              });
              this.setPhase('knee_ready');
              useSessionStore.getState().setKneeConnected(true);
              useSessionStore.getState().setSimConnected(true);
              this.checkFullyConnected();
            } else if (this.kneePacketCount % 50 === 0) {
              bleDiag.log({
                level: 'info', phase: 'data', device: 'knee',
                message: `Knee data OK (packet #${this.kneePacketCount})`,
                detail: `cadence: ${parsed.cadence_spm.toFixed(1)}spm`,
              });
            }

            this.onKneeDataCallback?.(parsed);
          } catch (parseErr: any) {
            bleDiag.log({
              level: 'error', phase: 'data', device: 'knee',
              message: 'Knee packet parse error',
              detail: parseErr.message,
            });
          }
        }
      );

      // Disconnect handler with auto-reconnect
      connected.onDisconnected((_error, _device) => {
        bleDiag.log({
          level: 'warn', phase: 'disconnect', device: 'knee',
          message: 'INSOLE_KNEE disconnected unexpectedly',
        });
        this.kneeDevice = null;
        this.kneePacketCount = 0;
        useSessionStore.getState().setKneeConnected(false);
        this.setPhase('knee_disconnected');

        if (attempt < this.MAX_RECONNECT_ATTEMPTS && this.onKneeDataCallback) {
          setTimeout(() => {
            bleDiag.log({
              level: 'info', phase: 'reconnect', device: 'knee',
              message: `Attempting reconnect to INSOLE_KNEE (${attempt + 1}/${this.MAX_RECONNECT_ATTEMPTS})...`,
            });
            this.connectKnee(device, this.onKneeDataCallback!, attempt + 1).catch((e) => {
              bleDiag.log({
                level: 'error', phase: 'reconnect', device: 'knee',
                message: 'Reconnect attempt failed', detail: e.message,
              });
            });
          }, this.RECONNECT_DELAY_MS);
        } else if (attempt >= this.MAX_RECONNECT_ATTEMPTS) {
          bleDiag.log({
            level: 'error', phase: 'reconnect', device: 'knee',
            message: `Reconnect failed after ${this.MAX_RECONNECT_ATTEMPTS} attempts`,
          });
          this.setPhase('error');
        }
      });

    } catch (e: any) {
      bleDiag.log({
        level: 'error', phase: 'connect', device: 'knee',
        message: 'connectKnee failed', detail: e.message,
      });
      this.setPhase('error');
      throw e;
    }
  }

  // ── Vest connection ──────────────────────────────────────────────────────

  /**
   * Connect to INSOLE_VEST, discover services, and subscribe to notifications.
   * Retries up to MAX_RECONNECT_ATTEMPTS times on unexpected disconnect.
   */
  async connectVest(
    device: Device,
    onData: (data: VestData) => void,
    attempt: number = 1
  ): Promise<void> {
    this.onVestDataCallback = onData;

    bleDiag.log({
      level: 'info', phase: 'connect', device: 'vest',
      message: `Attempting connection to INSOLE_VEST (attempt ${attempt}/${this.MAX_RECONNECT_ATTEMPTS})`,
    });
    this.setPhase('connecting_vest');

    try {
      const connected = await device.connect({ timeout: 10000 });
      this.vestDevice = connected;

      bleDiag.log({
        level: 'success', phase: 'connect', device: 'vest',
        message: 'INSOLE_VEST GATT connected',
        detail: `id: ${connected.id}  RSSI: ${this.vestRssi}dBm`,
      });

      bleDiag.log({ level: 'info', phase: 'discover', device: 'vest', message: 'Discovering vest services...' });
      this.setPhase('discovering_services_vest');

      await connected.discoverAllServicesAndCharacteristics();

      const services = await connected.services();
      const serviceUUIDs = services.map(s => s.uuid.toUpperCase());
      bleDiag.log({
        level: 'info', phase: 'discover', device: 'vest',
        message: `Services found: ${serviceUUIDs.length}`,
        detail: serviceUUIDs.join(', '),
      });

      bleDiag.log({ level: 'info', phase: 'notify', device: 'vest', message: 'Subscribing to vest characteristic notifications...' });
      this.setPhase('subscribing_vest');

      connected.monitorCharacteristicForService(
        BLEService.VEST_SERVICE,
        BLEService.VEST_CHAR,
        (error: BleError | null, characteristic: Characteristic | null) => {
          if (error) {
            if (error.errorCode === 2 || error.message?.includes('disconnected')) return;
            bleDiag.log({
              level: 'error', phase: 'notify', device: 'vest',
              message: 'Vest notification error', detail: error.message,
            });
            return;
          }

          if (!characteristic?.value) return;

          try {
            const parsed = this.parseVestPacket(characteristic.value);
            this.vestPacketCount++;

            if (this.vestPacketCount === 1) {
              bleDiag.log({
                level: 'success', phase: 'data', device: 'vest',
                message: 'First data packet received from INSOLE_VEST',
                detail: `lean: ${parsed.forward_lean_deg.toFixed(1)}°  sway: ${parsed.trunk_sway_rate_dps.toFixed(1)}°/s`,
              });
              this.setPhase('vest_ready');
              useSessionStore.getState().setVestConnected(true);
              useSessionStore.getState().setSimConnected(true);
              this.checkFullyConnected();
            } else if (this.vestPacketCount % 50 === 0) {
              bleDiag.log({
                level: 'info', phase: 'data', device: 'vest',
                message: `Vest data OK (packet #${this.vestPacketCount})`,
                detail: `lean: ${parsed.forward_lean_deg.toFixed(1)}°`,
              });
            }

            this.onVestDataCallback?.(parsed);
          } catch (parseErr: any) {
            bleDiag.log({
              level: 'error', phase: 'data', device: 'vest',
              message: 'Vest packet parse error', detail: parseErr.message,
            });
          }
        }
      );

      connected.onDisconnected((_error, _device) => {
        bleDiag.log({ level: 'warn', phase: 'disconnect', device: 'vest', message: 'INSOLE_VEST disconnected unexpectedly' });
        this.vestDevice = null;
        this.vestPacketCount = 0;
        useSessionStore.getState().setVestConnected(false);
        this.setPhase('vest_disconnected');

        if (attempt < this.MAX_RECONNECT_ATTEMPTS && this.onVestDataCallback) {
          setTimeout(() => {
            bleDiag.log({ level: 'info', phase: 'reconnect', device: 'vest', message: `Attempting reconnect to INSOLE_VEST...` });
            this.connectVest(device, this.onVestDataCallback!, attempt + 1).catch((e) => {
              bleDiag.log({ level: 'error', phase: 'reconnect', device: 'vest', message: 'Reconnect failed', detail: e.message });
            });
          }, this.RECONNECT_DELAY_MS);
        } else if (attempt >= this.MAX_RECONNECT_ATTEMPTS) {
          bleDiag.log({ level: 'error', phase: 'reconnect', device: 'vest', message: `Reconnect failed after ${this.MAX_RECONNECT_ATTEMPTS} attempts` });
          this.setPhase('error');
        }
      });

    } catch (e: any) {
      bleDiag.log({ level: 'error', phase: 'connect', device: 'vest', message: 'connectVest failed', detail: e.message });
      this.setPhase('error');
      throw e;
    }
  }

  // ── Phase completeness check ─────────────────────────────────────────────

  /** Sets phase to 'fully_connected' once BOTH devices have delivered first data */
  private checkFullyConnected(): void {
    const state = useSessionStore.getState();
    if (state.kneeConnected && state.vestConnected) {
      bleDiag.log({
        level: 'success', phase: 'data', device: 'system',
        message: '🎉 Both devices connected and streaming data',
      });
      this.setPhase('fully_connected');
    }
  }

  // ── Packet parsers ───────────────────────────────────────────────────────

  /**
   * Parse the 28-byte little-endian knee BLE packet.
   * Throws if buffer is wrong length so caller can log the mismatch.
   */
  parseKneePacket(base64Data: string): KneeData {
    const buffer = Buffer.from(base64Data, 'base64');
    const expected = 28;
    if (buffer.length < expected) {
      throw new Error(`Knee packet too short: expected ${expected} bytes, got ${buffer.length}. Raw: ${base64Data}`);
    }
    return {
      knee_flexion_deg:    buffer.readFloatLE(0),
      knee_valgus_deg:     buffer.readFloatLE(4),
      knee_impact_shock_g: buffer.readFloatLE(8),
      cadence_spm:         buffer.readFloatLE(12),
      stride_variability:  buffer.readFloatLE(16),
      stride_index:        buffer.readUInt32LE(20),
      timestamp_ms:        buffer.readUInt32LE(24),
    };
  }

  /**
   * Parse the 24-byte little-endian vest BLE packet.
   * Throws if buffer is wrong length so caller can log the mismatch.
   */
  parseVestPacket(base64Data: string): VestData {
    const buffer = Buffer.from(base64Data, 'base64');
    const expected = 24;
    if (buffer.length < expected) {
      throw new Error(`Vest packet too short: expected ${expected} bytes, got ${buffer.length}. Raw: ${base64Data}`);
    }
    return {
      forward_lean_deg:    buffer.readFloatLE(0),
      lateral_tilt_deg:    buffer.readFloatLE(4),
      vertical_bounce_g:   buffer.readFloatLE(8),
      trunk_sway_rate_dps: buffer.readFloatLE(12),
      lean_variability:    buffer.readFloatLE(16),
      timestamp_ms:        buffer.readUInt32LE(20),
    };
  }

  // ── Disconnect ───────────────────────────────────────────────────────────

  /**
   * Disconnect both devices and clear all callbacks.
   * Safe to call even if devices are not connected.
   */
  disconnect(): void {
    if (this.kneeDevice) {
      this.kneeDevice.cancelConnection().catch(() => {});
      this.kneeDevice = null;
    }
    if (this.vestDevice) {
      this.vestDevice.cancelConnection().catch(() => {});
      this.vestDevice = null;
    }
    if (this.scanTimeoutHandle) {
      clearTimeout(this.scanTimeoutHandle);
      this.scanTimeoutHandle = null;
    }
    this.manager.stopDeviceScan();
    this.onKneeDataCallback = null;
    this.onVestDataCallback  = null;
    this.kneePacketCount = 0;
    this.vestPacketCount = 0;

    bleDiag.log({ level: 'info', phase: 'disconnect', device: 'system', message: 'Disconnected all BLE devices' });
  }

  // ── Status ───────────────────────────────────────────────────────────────

  getConnectionStatus(): { knee: boolean; vest: boolean } {
    return {
      knee: this.kneeDevice !== null,
      vest: this.vestDevice !== null,
    };
  }

  getRssi(): { knee: number | null; vest: number | null } {
    return { knee: this.kneeRssi, vest: this.vestRssi };
  }
}

// Export singleton
export default new BLEService();
