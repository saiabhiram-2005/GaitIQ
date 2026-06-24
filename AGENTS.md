# AGENTS.md — Project Context for All Agent Sessions

> **READ THIS FIRST.** Every agent session must read this file before performing any task.
> Never re-explain the project to an agent — point it here instead.

---

## Project Overview

This is an AI-powered wearable system for real-time gait biomechanics monitoring and overuse injury prediction in athletes. The system detects fatigue-driven movement deterioration using two IMU-only ESP32-C3 devices communicating via **BLE 5.0** to a **React Native mobile app** running on iPhone 14 Plus (Expo Go) that performs all ML inference and displays real-time feedback to the athlete and coach.

---

## CURRENT PHASE

**Phase 1 MVP — Hardware in hand**
- Both ESP32-C3 boards are physically available and ready to be flashed
- BLE is the **primary** connectivity; WiFi is the fallback
- Sim server (`server/sim/index.js`) is available for development without hardware
- **Toggle `DATA_MODE`** in `app/src/services/useSimData.ts` to switch modes:
  - `'WEBSOCKET'` → connects to sim server (development)
  - `'BLE'`       → connects to real ESP32-C3 hardware (production)
- Target device: **iPhone 14 Plus** running the app via **Expo Go**

---

## Hardware Devices

The FSR insole has been **removed entirely** from the system. The system now has **two devices only**.

### Device 1 — Knee Module (ESP32-C3 #1)

- **MPU-6050 IMU** (I2C, SDA=8, SCL=9) mounted at the knee
- **Axis use:** Madgwick filter extracts pitch (knee flexion) and roll (knee valgus)
- **Gait event:** heel strike detected from accel-Z threshold (>2.5g, 3 consecutive samples)
- **BLE Device Name:** `INSOLE_KNEE`
- **BLE Service UUID:** `6E400001-B5A3-F393-E0A9-E50E24DCCA9E`
- **BLE Char UUID:**    `6E400003-B5A3-F393-E0A9-E50E24DCCA9E`  (Notify)
- **BLE packet:** 28 bytes, little-endian, per detected stride
- **Transmission:** event-driven, ~2 Hz at normal cadence

### Device 2 — Chest Vest (ESP32-C3 #2)

- **MPU-6050 IMU** (I2C, SDA=8, SCL=9) mounted horizontally on upper chest
- **Axis orientation:** X→forward, Y→left, Z→up
- **Calibration:** captures zero-reference pitch/roll at startup (athlete stands upright)
- **BLE Device Name:** `INSOLE_VEST`
- **BLE Service UUID:** `12345678-1234-1234-1234-123456789ABC`
- **BLE Char UUID:**    `12345678-1234-1234-1234-123456789ABD`  (Notify)
- **BLE packet:** 24 bytes, little-endian, continuous
- **Transmission:** 20 Hz (every 50 ms)

---

## BLE Architecture

- Both ESPs are **BLE peripherals** advertising continuously
- The React Native app is the **single BLE central**
- ESPs do **NOT** communicate with each other
- All data fusion happens **exclusively on the phone**
- On disconnect: ESP restarts advertising immediately; app reconnects after 2s

---

## The 10 Biomechanical Features (LSTM input vector)

These are the features produced by the hardware and consumed by the LSTM model.

| # | Feature                 | Unit   | Source Device | Source Signal          |
|---|------------------------|--------|---------------|------------------------|
| 1 | `knee_flexion_deg`     | °      | Knee module   | Madgwick pitch at heel strike |
| 2 | `knee_valgus_deg`      | °      | Knee module   | Madgwick roll at heel strike  |
| 3 | `knee_impact_shock_g`  | g      | Knee module   | Peak accel magnitude at heel strike |
| 4 | `cadence_spm`          | spm    | Knee module   | 60 / inter-strike interval    |
| 5 | `stride_variability`   | s      | Knee module   | Rolling std of last 10 intervals |
| 6 | `forward_lean_deg`     | °      | Chest vest    | Pitch − zero-reference pitch  |
| 7 | `lateral_tilt_deg`     | °      | Chest vest    | abs(roll − zero-reference roll) |
| 8 | `vertical_bounce_g`    | g      | Chest vest    | Peak-to-peak accel-Z over 10 samples |
| 9 | `trunk_sway_rate_dps`  | °/s    | Chest vest    | Gyro-Y magnitude              |
| 10 | `lean_variability`    | °      | Chest vest    | Std of pitch over 20 samples  |

---

## BLE Packet Layouts

### Knee packet (28 bytes, little-endian)

| Bytes  | Field                | Type    |
|--------|---------------------|---------|
| 0–3    | `knee_flexion_deg`  | float32 |
| 4–7    | `knee_valgus_deg`   | float32 |
| 8–11   | `knee_impact_shock_g` | float32 |
| 12–15  | `cadence_spm`       | float32 |
| 16–19  | `stride_variability` | float32 |
| 20–23  | `stride_index`      | uint32  |
| 24–27  | `timestamp_ms`      | uint32  |

### Vest packet (24 bytes, little-endian)

| Bytes  | Field                   | Type    |
|--------|------------------------|---------|
| 0–3    | `forward_lean_deg`      | float32 |
| 4–7    | `lateral_tilt_deg`      | float32 |
| 8–11   | `vertical_bounce_g`     | float32 |
| 12–15  | `trunk_sway_rate_dps`   | float32 |
| 16–19  | `lean_variability`      | float32 |
| 20–23  | `timestamp_ms`          | uint32  |

---

## ML Models

### LSTM — Fatigue Progression Detector

- **Framework:** TensorFlow / Keras, deployed via TFLite (INT8 quantised)
- **Input:** rolling window of 30 consecutive strides × 10 features = `(30, 10)`
- **Architecture:**
  - LSTM layer 1: 64 units, `return_sequences=True`, Dropout 0.3
  - LSTM layer 2: 32 units, `return_sequences=False`, Dropout 0.3
  - Dense: 32 units, ReLU activation
  - Output: `Dense(1)`, Sigmoid activation
- **Output:** continuous fatigue score 0.0 (fresh) → 1.0 (high injury risk)
- **Training datasets:** DUO-GAIT (fatigue conditions)
- **Synthetic vest features:** Features 6–10 are synthetically approximated from DUO-GAIT stride data for pretraining. Replace with real vest hardware data during fine-tuning.

> **Note:** The CNN gait classifier has been removed from this phase. The LSTM is the primary model for Phase 1 MVP.

---

## Gait Symmetry Index (GSI)

```
GSI = 1 − ( |Left_metric − Right_metric| / ((Left_metric + Right_metric) / 2) )
```

- GSI of **1.0** = perfect symmetry
- GSI **below 0.85** = clinically significant asymmetry → triggers alert
- In Phase 1, GSI is computed from knee flexion and valgus asymmetry between strides

---

## Alert Thresholds

| Condition                         | Action                               |
|-----------------------------------|--------------------------------------|
| Fatigue score > 0.70              | Amber alert to athlete               |
| Fatigue score > 0.85              | Red alert, push notification to coach |
| GSI < 0.85 on any metric          | Asymmetry alert                      |
| `knee_valgus_deg` > 6°            | Knee valgus warning                  |
| `knee_valgus_deg` > 10°           | Knee valgus critical — ITB risk      |
| `knee_impact_shock_g` > 8g        | Stress fracture risk flag            |
| `stride_variability` > 0.08s      | Rhythm loss warning                  |

---

## Mobile App (React Native)

- **Platform:** iOS (iPhone 14 Plus, Expo Go) + Android
- **BLE library:** `react-native-ble-plx` (manages both simultaneous connections)
- **TFLite library:** `tflite-react-native` (runs LSTM on-device)

### Key files

| File | Purpose |
|------|---------|
| `app/src/services/BLEService.ts`      | Singleton BLE manager — scan, connect, parse packets |
| `app/src/services/useSimData.ts`      | Data hook — `DATA_MODE` toggle at top |
| `app/src/store/useSessionStore.ts`    | Zustand global state — all sensor + computed fields |

### Screens

| Screen | Description |
|--------|-------------|
| **Live Dashboard** | Knee metrics + trunk lean display, GSI score + sparkline, fatigue score bar |
| **Coach View** | Multi-athlete monitor, receives FCM push alerts via WiFi |
| **Post-Run Report** | Fatigue curve, lean trend, asymmetry over time, text recommendations |

- **Backend:** Firebase Realtime Database (live sync) + Firebase Cloud Messaging (coach push notifications)
- **Composite injury risk score:** weighted fusion of fatigue score + knee valgus + GSI into a single 0–100 score

---

## Simulation Server

- Location: `server/sim/index.js`
- Port: 8080 (WebSocket)
- Streams:
  - `knee`  at 10 Hz — stride-event knee features with fatigue degradation
  - `vest`  at 20 Hz — continuous trunk kinematics with fatigue degradation
- Commands: `reset`, `pause`, `resume`, `setFatigue`
- To run: `cd server/sim && npm start`

---

## ML Pipeline (Python, in `/ml/` Directory)

- **Language:** Python 3.10+
- **Approved libraries:** `tensorflow`, `numpy`, `scipy`, `pandas`, `scikit-learn`, `optuna`, `matplotlib`, `tflite-runtime`
- **Training runs on:** Google Colab (GPU) or local machine

### Workflow

1. Data preprocessing → `/ml/data/processed/`
2. Feature extraction → 10-feature vectors per stride (5 knee + 5 synthetic vest)
3. LSTM training with early stopping (`patience=10`)
4. Evaluation: precision, recall, F1
5. TFLite export with INT8 post-training quantisation
6. Fine-tuning on real vest hardware data (replace features 6–10)

---

## Repository Structure

```
IDP2026/
├── ml/
│   ├── data/
│   │   ├── raw/
│   │   └── processed/
│   ├── training/
│   │   └── lstm_fatigue_trainer.py
│   ├── evaluation/
│   ├── checkpoints/
│   └── tflite_export/
├── firmware/
│   ├── shared/             ← config.h, MadgwickFilter.h/.cpp
│   ├── knee/               ← ESP32-C3 #1 (knee_firmware.ino + README.md)
│   └── vest/               ← ESP32-C3 #2 (vest_firmware.ino + README.md)
├── app/
│   └── src/
│       ├── services/
│       │   ├── BLEService.ts      ← BLE singleton
│       │   └── useSimData.ts      ← DATA_MODE toggle here
│       ├── store/
│       │   └── useSessionStore.ts ← Zustand global state
│       ├── screens/
│       └── navigation/
├── server/
│   └── sim/
│       └── index.js        ← WebSocket sim server
├── .antigravityignore
├── .gitignore
└── AGENTS.md               ← this file
```

---

## File Ownership (Two-Person Team)

| Owner | Directories |
|-------|-------------|
| **Person A** | `/ml/` — all data pipeline, model training, TFLite export |
| **Person B** | `/firmware/` — both ESP32-C3 codebases; `/app/` — React Native app; `/server/` — sim server |
| **Shared** | Firebase config, `AGENTS.md`, repo-level config |

---

## Branch Naming Convention

| Branch | Purpose |
|--------|---------|
| `main` | Protected, PR only |
| `dev` | Integration branch |
| `person-a/ml-*` | All ML work branches |
| `person-b/fw-*` | Firmware branches |
| `person-b/app-*` | App branches |

**Model assets handoff:** When TFLite models are ready, Person A commits them to a branch called `model-assets`. Person B pulls this branch and copies `.tflite` files into `/app/assets/`.

---

## Token Efficiency Rules for All Agents

- **Never re-explain the project** — always read `AGENTS.md` first
- Use **Gemini Flash** for boilerplate and simple edits
- Use **Claude Sonnet** for architecture decisions and complex logic
- Use **Gemini Pro High** only when lower models fail 2+ times
- Always use **Manager View** for multi-file or multi-step tasks
- **Commit and push** before ending any session
- Leave **comments in all firmware files** explaining BLE packet structure
