/**
 * Smart Wearable Simulation Server — index.js
 *
 * Simulates the two ESP32-C3 BLE devices over WebSocket for
 * development and testing. Mirrors the exact BLE packet semantics
 * so the React Native app needs only a thin transport shim to switch
 * from WebSocket (dev) to BLE (production).
 *
 * Hardware devices simulated:
 *   Device 1 — Knee Module (ESP32-C3 + MPU-6050 at knee)
 *   Device 2 — Chest Vest  (ESP32-C3 + MPU-6050 on upper chest)
 *
 * Streams
 *   knee  → 10 Hz  (every 100 ms)  — stride-event features from knee IMU
 *   vest  → 20 Hz  (every 50 ms)   — continuous trunk kinematics
 *
 * Commands accepted from client
 *   { "command": "reset" }
 *   { "command": "pause" }
 *   { "command": "resume" }
 *   { "command": "setFatigue", "value": 0.0-1.0 }
 */

'use strict';

const { WebSocketServer, WebSocket } = require('ws');

// ─── Constants ──────────────────────────────────────────────────────────────

const PORT           = 8080;
const SESSION_LENGTH = 3600;   // seconds — 60-minute loop
const KNEE_HZ        = 10;     // 10 Hz  → interval 100 ms
const VEST_HZ        = 20;     // 20 Hz  → interval 50 ms
const LOG_INTERVAL   = 10;     // seconds between console status lines
const ALERT_DEBOUNCE = 30;     // seconds before same alert type can re-fire

// ─── State ───────────────────────────────────────────────────────────────────

let sessionTime      = 0;      // elapsed seconds, 0–3600 looping
let paused           = false;
let fatigueOverride  = null;   // null = use sessionTime-based fatigue
let strideIndex      = 0;      // increments each knee tick
let latestFatigue    = 0;      // cached for status log

// Alert debounce: maps alert type → timestamp (ms) of last fire
const lastAlertTime  = {};

// ─── Utility: Box-Muller Gaussian ────────────────────────────────────────────

/**
 * Returns a normally distributed random number.
 * @param {number} mean
 * @param {number} std  standard deviation
 * @returns {number}
 */
function gaussian(mean, std) {
  const u1 = Math.random();
  const u2 = Math.random();
  const z  = Math.sqrt(-2 * Math.log(u1 === 0 ? 1e-10 : u1)) *
              Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

/** Clamp a value between lo and hi. */
function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

/** Round to n decimal places. */
function round(value, n = 2) {
  const f = 10 ** n;
  return Math.round(value * f) / f;
}

/**
 * Sigmoid mapped so that:
 *   fatigue=0.0 → ≈0.047  (near zero)
 *   fatigue=0.5 → 0.5
 *   fatigue=1.0 → ≈0.953  (near one)
 */
function sigmoidFatigue(fatigue) {
  return 1 / (1 + Math.exp(-(fatigue * 6 - 3)));
}

// ─── Fatigue ─────────────────────────────────────────────────────────────────

/** Returns the current fatigue factor (0.0–1.0). */
function getFatigue() {
  if (fatigueOverride !== null) return fatigueOverride;
  return sessionTime / SESSION_LENGTH;
}

// ─── Stream generators ───────────────────────────────────────────────────────

/**
 * Build one knee packet.
 *
 * Simulates stride-event biomechanical features from the knee IMU.
 * All values degrade realistically as fatigue increases.
 *
 * Fields match firmware BLE packet exactly:
 *   knee_flexion_deg     — Madgwick pitch at heel strike
 *   knee_valgus_deg      — Madgwick roll at heel strike
 *   knee_impact_shock_g  — peak accel magnitude at heel strike
 *   cadence_spm          — strides per minute
 *   stride_variability   — std of last 10 stride intervals (seconds)
 *   stride_index         — incrementing stride counter
 *   fatigue_score        — server-side computed sigmoid fatigue
 */
function buildKneeData() {
  const fatigue = getFatigue();
  strideIndex++;

  // Knee flexion decreases (stiffer, less flexion) as athlete tires
  const knee_flexion_deg = round(
    clamp(gaussian(162, 3) - fatigue * 8, 140, 175), 2
  );

  // Valgus worsens with fatigue (knees cave inward)
  const knee_valgus_deg = round(
    clamp(gaussian(2, 0.8) + fatigue * 5, 0, 15), 2
  );

  // Impact shock increases with fatigue (worse shock absorption)
  const knee_impact_shock_g = round(
    clamp(gaussian(4.5, 0.4) * (1 + fatigue * 0.3), 2, 12), 2
  );

  // Cadence drops with fatigue
  const cadence_spm = round(
    clamp(gaussian(170, 4) - fatigue * 12, 130, 200), 1
  );

  // Step-to-step variability worsens with fatigue
  const stride_variability = round(
    clamp(gaussian(0.03, 0.005) * (1 + fatigue * 2), 0.01, 0.15), 4
  );

  const fatigue_score = round(
    clamp(sigmoidFatigue(fatigue) + gaussian(0, 0.02), 0, 1), 4
  );
  latestFatigue = fatigue_score;

  return {
    knee_flexion_deg,
    knee_valgus_deg,
    knee_impact_shock_g,
    cadence_spm,
    stride_variability,
    stride_index: strideIndex,
    fatigue_score,
  };
}

/**
 * Build one vest packet.
 *
 * Simulates continuous trunk kinematics from the chest IMU at 20 Hz.
 * All values degrade realistically as fatigue increases.
 *
 * Fields match firmware BLE packet exactly:
 *   forward_lean_deg     — pitch relative to standing zero-reference
 *   lateral_tilt_deg     — abs(roll - zero_ref), always positive
 *   vertical_bounce_g    — peak-to-peak accel-Z over last 10 samples
 *   trunk_sway_rate_dps  — instantaneous gyro-Y magnitude (°/s)
 *   lean_variability     — std of pitch over last 20 samples
 *   fatigue_score        — server-side computed sigmoid fatigue
 */
function buildVestData() {
  const fatigue = getFatigue();

  // Forward lean increases as athlete slumps with fatigue
  // Elite fresh runners: 5–10°; fatigued: can reach 15°+
  const forward_lean_deg = round(
    clamp(gaussian(7, 1.5) + fatigue * 4, 3, 20), 2
  );

  // Lateral tilt worsens with fatigue (trunk sway increases)
  const lateral_tilt_deg = round(
    clamp(gaussian(2, 0.8) + fatigue * 6, 0, 18), 2
  );

  // Vertical bounce amplifies slightly with fatigue
  const vertical_bounce_g = round(
    clamp(gaussian(0.8, 0.1) * (1 + fatigue * 0.4), 0.3, 2.0), 3
  );

  // Trunk sway rate (lateral angular velocity) increases with fatigue
  const trunk_sway_rate_dps = round(
    clamp(gaussian(15, 3) * (1 + fatigue * 0.5), 5, 60), 2
  );

  // Lean variability worsens significantly with fatigue
  const lean_variability = round(
    clamp(gaussian(0.8, 0.2) * (1 + fatigue * 1.5), 0.2, 5.0), 3
  );

  const fatigue_score = round(
    clamp(sigmoidFatigue(fatigue) + gaussian(0, 0.02), 0, 1), 4
  );

  return {
    forward_lean_deg,
    lateral_tilt_deg,
    vertical_bounce_g,
    trunk_sway_rate_dps,
    lean_variability,
    fatigue_score,
  };
}

// ─── Alert evaluation ────────────────────────────────────────────────────────

/**
 * Checks alert conditions against the latest knee data.
 * Returns an array of zero or more alert message objects.
 * Applies a 30-second debounce per alert type.
 */
function evaluateAlerts(kneeData) {
  const now    = Date.now();
  const alerts = [];

  /**
   * Attempt to fire an alert.
   * @param {string} type       — alert identifier (used as debounce key)
   * @param {string} severity   — "warning" | "critical"
   * @param {string} message    — human-readable description
   * @param {number} value      — measured value that triggered the alert
   * @param {number} threshold  — threshold that was crossed
   */
  function tryAlert(type, severity, message, value, threshold) {
    const last = lastAlertTime[type] || 0;
    if (now - last < ALERT_DEBOUNCE * 1000) return; // still in debounce window
    lastAlertTime[type] = now;
    alerts.push({ type, severity, message, value: round(value, 4), threshold });
  }

  const { fatigue_score, knee_valgus_deg, knee_impact_shock_g, stride_variability } = kneeData;

  // Fatigue alerts
  if (fatigue_score > 0.85) {
    tryAlert('fatigue', 'critical', 'Reduce intensity now', fatigue_score, 0.85);
  } else if (fatigue_score > 0.70) {
    tryAlert('fatigue', 'warning', 'Fatigue building', fatigue_score, 0.70);
  }

  // Knee valgus — inward collapse risk
  if (knee_valgus_deg > 10) {
    tryAlert('valgus', 'critical', 'Severe knee valgus — ITB risk', knee_valgus_deg, 10);
  } else if (knee_valgus_deg > 6) {
    tryAlert('valgus', 'warning', 'Knee valgus detected', knee_valgus_deg, 6);
  }

  // Impact shock — stress fracture risk
  if (knee_impact_shock_g > 8) {
    tryAlert('shock', 'warning', 'High knee impact — stress fracture risk', knee_impact_shock_g, 8);
  }

  // Stride variability — coordination loss
  if (stride_variability > 0.08) {
    tryAlert('variability', 'warning', 'High stride variability — loss of rhythm', stride_variability, 0.08);
  }

  return alerts;
}

// ─── WebSocket server ─────────────────────────────────────────────────────────

const wss = new WebSocketServer({ port: PORT });

/** Broadcast a JSON message to all connected clients. */
function broadcast(obj) {
  const payload = JSON.stringify(obj);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

/** Emit a stream packet to all clients. */
function emit(stream, data) {
  broadcast({ stream, timestamp: Date.now(), data });
}

wss.on('connection', (ws, req) => {
  const ip = req.socket.remoteAddress;
  console.log(`[WS] Client connected from ${ip}  (total: ${wss.clients.size})`);

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      console.warn('[WS] Non-JSON message ignored:', raw.toString().slice(0, 80));
      return;
    }

    switch (msg.command) {
      case 'reset':
        sessionTime     = 0;
        fatigueOverride = null;
        strideIndex     = 0;
        Object.keys(lastAlertTime).forEach((k) => delete lastAlertTime[k]);
        console.log('[CMD] reset — session restarted from 0');
        break;

      case 'pause':
        paused = true;
        console.log('[CMD] pause — streams suspended');
        break;

      case 'resume':
        paused = false;
        console.log('[CMD] resume — streams active');
        break;

      case 'setFatigue': {
        const v = parseFloat(msg.value);
        if (isNaN(v) || v < 0 || v > 1) {
          console.warn('[CMD] setFatigue: value must be 0.0–1.0, got', msg.value);
        } else {
          fatigueOverride = v;
          console.log(`[CMD] setFatigue → ${v.toFixed(3)} (manual override)`);
        }
        break;
      }

      default:
        console.warn('[CMD] Unknown command:', msg.command);
    }
  });

  ws.on('close', () => {
    console.log(`[WS] Client disconnected  (total: ${wss.clients.size})`);
  });

  ws.on('error', (err) => {
    console.error('[WS] Socket error:', err.message);
  });
});

wss.on('error', (err) => {
  console.error('[WS] Server error:', err.message);
  process.exit(1);
});

// ─── Simulation loops ─────────────────────────────────────────────────────────

// Knee — 10 Hz (100 ms) — stride-event features
setInterval(() => {
  if (paused) return;

  const data   = buildKneeData();
  emit('knee', data);

  // Evaluate and emit alerts based on knee data
  const alerts = evaluateAlerts(data);
  alerts.forEach((alertData) => {
    broadcast({ stream: 'alert', timestamp: Date.now(), data: alertData });
    console.log(`[ALERT] ${alertData.severity.toUpperCase()} — ${alertData.message} (${alertData.value})`);
  });
}, 1000 / KNEE_HZ);

// Vest — 20 Hz (50 ms) — continuous trunk kinematics
setInterval(() => {
  if (paused) return;
  emit('vest', buildVestData());
}, 1000 / VEST_HZ);

// Session clock — advances 1 second of sim time per real second
// Loops at SESSION_LENGTH so fatigue cycles through a full 60-minute run
setInterval(() => {
  if (paused) return;
  if (fatigueOverride !== null) return; // manual override; clock does not advance
  sessionTime = (sessionTime + 1) % SESSION_LENGTH;
}, 1000);

// Status log — every 10 seconds
setInterval(() => {
  const elapsed = String(sessionTime).padStart(4, ' ');
  const fatigue  = round(getFatigue(), 4);
  const clients  = wss.clients.size;
  console.log(
    `[${elapsed}s] fatigue=${fatigue} | fatigue_score=${round(latestFatigue, 3)} | clients=${clients}${paused ? ' | PAUSED' : ''}`,
  );
}, LOG_INTERVAL * 1000);

// ─── Startup banner ───────────────────────────────────────────────────────────

wss.on('listening', () => {
  console.log('┌─────────────────────────────────────┐');
  console.log('│  Smart Wearable Sim Server v2.0     │');
  console.log(`│  WebSocket: ws://localhost:${PORT}     │`);
  console.log('│  Streams: knee(10Hz) vest(20Hz)     │');
  console.log('│  Devices: Knee IMU + Chest Vest IMU │');
  console.log('│  Commands: reset|pause|resume|      │');
  console.log('│            setFatigue               │');
  console.log('└─────────────────────────────────────┘');
});
