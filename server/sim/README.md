# Smart Insole Simulation Server

WebSocket server that simulates the three ESP32-C3 BLE devices
(`insole`, `knee`, `vest`) for development and testing.

When real hardware is ready, the React Native app replaces the
WebSocket transport with `react-native-ble-plx` — **all message
formats and field names are identical.**

---

## Installation

```bash
cd server/sim
npm install
```

---

## Running

```bash
# Standard
npm start          # node index.js

# With auto-restart on file change
npm run dev        # nodemon index.js
```

The server starts on **`ws://localhost:8080`**.

---

## Connecting from the React Native App

```js
// During development, point the WebSocket URL to your machine's LAN IP
// so the phone (on the same Wi-Fi) can reach it.
//
// Example (Expo dev client):
const WS_URL = __DEV__ ? 'ws://192.168.1.x:8080' : null; // null → use BLE

const ws = new WebSocket(WS_URL);

ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  // msg.stream  → "insole" | "knee" | "vest" | "alert"
  // msg.timestamp → unix ms
  // msg.data    → stream-specific object (see below)
};
```

---

## Message Envelope

Every message from the server follows this shape:

```json
{
  "stream": "insole",
  "timestamp": 1715000000000,
  "data": { }
}
```

---

## Stream 1 — `insole` (20 Hz / every 50 ms)

Simulates a 60-minute running session. `sessionTime` increments
from 0 → 3600 s then loops. All metrics degrade with a
**fatigue factor = sessionTime / 3600**.

| Field | Type | Description |
|-------|------|-------------|
| `heel_peak_force_N` | float | Max heel FSR force during stance (N) |
| `heel_loading_rate_Ns` | float | Force rise rate at heel strike (N/s) |
| `heel_contact_time_ms` | float | Duration heel is loaded (ms) |
| `midfoot_peak_force_N` | float | Max arch FSR force (N) |
| `midfoot_contact_duration_ms` | float | Duration arch is loaded (ms) |
| `forefoot_peak_force_N` | float | Max forefoot FSR force (N) |
| `toe_off_force_N` | float | Push-off force at terminal stance (N) |
| `foot_strike_angle_deg` | float | IMU foot angle at heel strike (°) |
| `stride_cadence_spm` | float | Strides per minute |
| `fatigue_score` | float | 0.0 (fresh) → 1.0 (high risk) |
| `gsi_score` | float | Gait Symmetry Index 1.0 (perfect) → 0.75 |
| `stance_asymmetry_pct` | float | L/R stance time difference % |
| `left_stance_time_ms` | float | Left foot ground contact (ms) |
| `right_stance_time_ms` | float | Right foot ground contact (ms) |
| `left_stride_length_m` | float | Left stride length (m) |
| `right_stride_length_m` | float | Right stride length (m) |
| `left_swing_time_ms` | float | Left foot airtime (ms) |
| `right_swing_time_ms` | float | Right foot airtime (ms) |
| `stride_index` | int | Monotonically increasing stride counter |
| `is_left_foot` | boolean | Which foot this stride belongs to |

---

## Stream 2 — `knee` (10 Hz / every 100 ms)

Simulates the knee-mounted MPU-6050.

| Field | Type | Description |
|-------|------|-------------|
| `knee_flexion_angle_deg` | float | Flexion angle at heel strike (°) |
| `knee_valgus_angle_deg` | float | Valgus (inward collapse) angle (°) |
| `knee_impact_shock_g` | float | Impact shock transmission (g) |
| `left_right_cadence_asymmetry_pct` | float | Cadence asymmetry L vs R (%) |
| `stride_variability_sigma` | float | Step-to-step variability σ |

---

## Stream 3 — `vest` (1 Hz / every 1000 ms)

Simulates the MAX30102 heart rate sensor and MPX5010 pressure sensor.

| Field | Type | Description |
|-------|------|-------------|
| `heart_rate_bpm` | int | Heart rate. Ramps 72→160 over 60 min |
| `spo2_pct` | float | Blood oxygen saturation (%) |
| `breathing_rate_bpm` | float | Breaths per minute |
| `breathing_stride_coupling` | float | 1.0 = well coupled, 0.5 = decoupled |

---

## Stream 4 — `alert` (event-driven)

Fired when an alert threshold is crossed. Same stream as the
others — filter by `msg.stream === 'alert'`.

```json
{
  "stream": "alert",
  "timestamp": 1715000000000,
  "data": {
    "type": "fatigue",
    "severity": "warning",
    "message": "Fatigue building",
    "value": 0.71,
    "threshold": 0.70
  }
}
```

| `type` | `severity` | Condition |
|--------|-----------|-----------|
| `fatigue` | `warning` | `fatigue_score > 0.70` |
| `fatigue` | `critical` | `fatigue_score > 0.85` |
| `asymmetry` | `warning` | `stance_asymmetry_pct > 10` |
| `asymmetry` | `critical` | `stance_asymmetry_pct > 15` |
| `loading_rate` | `warning` | `heel_loading_rate_Ns > 1370` |
| `gsi` | `warning` | `gsi_score < 0.85` |

Each alert type is **debounced 30 seconds** — the same type
cannot fire again until the debounce window expires.

---

## Commands (App → Server)

Send JSON over the same WebSocket connection:

```js
ws.send(JSON.stringify({ command: 'reset' }));
ws.send(JSON.stringify({ command: 'pause' }));
ws.send(JSON.stringify({ command: 'resume' }));
ws.send(JSON.stringify({ command: 'setFatigue', value: 0.85 }));
```

| Command | Effect |
|---------|--------|
| `reset` | Resets `sessionTime` to 0, clears debounce timers |
| `pause` | Suspends all three streams |
| `resume` | Resumes all three streams |
| `setFatigue` | Manually pins fatigue to a value (0.0–1.0) for UI testing |

`setFatigue` is useful for jumping straight to a high-fatigue
state to test alert rendering without waiting 50+ minutes.
Set `value: null` to return to session-time-based fatigue.

---

## Switching to Real BLE

1. Remove the WebSocket connection from the app.
2. Initialise `react-native-ble-plx` and scan for the three
   service UUIDs (`INSOLE_SERVICE_UUID`, `KNEE_SERVICE_UUID`,
   `VEST_SERVICE_UUID` — assigned by the firmware team).
3. The field names and data types in the BLE characteristic
   JSON payloads are intentionally identical to this server's
   output — only the transport changes.

---

## Console Output

```
┌─────────────────────────────────────┐
│  Smart Insole Sim Server v1.0       │
│  WebSocket: ws://localhost:8080     │
│  Streams: insole(20Hz) knee(10Hz)  │
│           vest(1Hz)                 │
│  Commands: reset|pause|resume|      │
│            setFatigue               │
└─────────────────────────────────────┘
[  10s] fatigue=0.0028 | GSI=0.978 | HR=72 | asym=1.4% | clients=1
[  20s] fatigue=0.0056 | GSI=0.975 | HR=73 | asym=1.7% | clients=1
```
