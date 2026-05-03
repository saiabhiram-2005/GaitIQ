# AGENTS.md — Project Context for All Agent Sessions

> **READ THIS FIRST.** Every agent session must read this file before performing any task.
> Never re-explain the project to an agent — point it here instead.

---

## Project Overview

This is an AI-powered wearable system for real-time gait asymmetry detection and overuse injury prediction in athletes. The system targets three injuries: **tibial stress fractures**, **plantar fasciitis**, and **iliotibial band syndrome** — all caused by gait asymmetry (unequal load distribution between left and right foot across thousands of strides per training session).

The system has **three physical hardware devices**, each with its own ESP32-C3 microcontroller, communicating via **BLE 5.0** to a single **React Native mobile app** that runs all ML inference and displays real-time feedback to the athlete and coach.

---

## Hardware Devices

### Device 1 — Smart Insole (ESP32-C3 #1)

- **8× Force Sensing Resistors** in 3 anatomical regions:
  - **Region 1 — Heel:** `FSR_1a` (medial heel), `FSR_1b` (lateral heel)
    → captures impact peak force and loading rate (stress fracture risk)
  - **Region 2 — Midfoot:** `FSR_2a` (medial arch), `FSR_2b` (lateral arch)
    → captures pronation and arch loading (plantar fasciitis risk)
  - **Region 3 — Forefoot:** `FSR_3a` (medial metatarsal), `FSR_3b` (lateral metatarsal)
    → captures toe-off force and push-off power (fatigue + Achilles marker)
  - `FSR_4a`, `FSR_4b`: redundancy sensors *(confirm placement with hardware team)*
- **MPU-6050 IMU** (I2C): 3-axis accelerometer + 3-axis gyroscope
  → foot strike angle, pronation rate, foot kinematics
- **Li-Po battery** + **TP4056** charge management IC
- **Sampling rate:** 100 Hz ADC across all FSR channels
- **BLE transmission:** 40-byte packet at **20 Hz** after gait feature extraction

### Device 2 — Knee Module (ESP32-C3 #2)

- **MPU-6050 IMU** mounted at the knee
  → knee flexion angle at heel strike, valgus/varus motion, impact shock transmission, left/right knee asymmetry
- **BLE transmission rate:** 10 Hz (sufficient for knee kinematics)

### Device 3 — Smart Vest (ESP32-C3 #3)

- **MAX30102** (I2C): heart rate (BPM) + SpO2 via photoplethysmography
- **MPX5010:** thoracic pressure sensor for breathing rate and breathing-stride coupling detection
- **BLE transmission rate:** 1 Hz (HR and RR change slowly)

---

## BLE Architecture

- All three ESPs are **BLE peripherals**
- The React Native app is the **single BLE central**
- ESPs do **NOT** communicate with each other
- All data fusion happens **exclusively on the phone**
- Each ESP has a distinct BLE Service UUID (to be assigned during firmware development — placeholder names: `INSOLE_SERVICE_UUID`, `KNEE_SERVICE_UUID`, `VEST_SERVICE_UUID`)
- Transmission rates are staggered to reduce BLE congestion: insole 20 Hz, knee 10 Hz, vest 1 Hz

---

## The 9 Biomechanical Features (Insole, Per Stride)

These are extracted by the ESP32-C3 firmware on the insole and packed into every 40-byte BLE packet:

| # | Feature | Unit | Source |
|---|---------|------|--------|
| 1 | Heel peak force | N | max(`FSR_1a` + `FSR_1b`) during stance |
| 2 | Heel loading rate | N/s | ΔForce/ΔTime during heel strike rise |
| 3 | Heel contact time | ms | duration `FSR_1a` or `1b` exceeds threshold |
| 4 | Midfoot peak force | N | max(`FSR_2a` + `FSR_2b`) during stance |
| 5 | Midfoot contact duration | ms | duration arch is loaded |
| 6 | Forefoot peak force | N | max(`FSR_3a` + `FSR_3b`) during stance |
| 7 | Toe-off force | N | peak `FSR_3a`/`3b` value at terminal stance |
| 8 | Foot strike angle | ° | MPU-6050 gyroscope at heel strike |
| 9 | Stride cadence | spm | strides per minute, computed from inter-strike interval |

---

## ML Models

### CNN — Gait Pattern Classifier

- **Framework:** TensorFlow / Keras, deployed via TFLite (INT8 quantised)
- **Input:** 2D matrix — 8 sensors × 50 time steps (single stance phase)
- **Output:** 4-class softmax
  - Class 0: Normal gait
  - Class 1: Overpronation (plantar fasciitis risk)
  - Class 2: Heel strike asymmetry (stress fracture risk)
  - Class 3: Lateral load imbalance (ITB syndrome risk)
- **Training datasets:** UNB StepUP-P150, Ferber Running Injury Clinic (1,798 subjects)

### LSTM — Fatigue Progression Detector

- **Framework:** TensorFlow / Keras, deployed via TFLite (INT8 quantised)
- **Input:** rolling window of 30 consecutive strides × 9 features = `(30, 9)`
- **Architecture:**
  - LSTM layer 1: 64 units, `return_sequences=True`, Dropout 0.3
  - LSTM layer 2: 32 units, `return_sequences=False`, Dropout 0.3
  - Dense: 32 units, ReLU activation
  - Output: `Dense(1)`, Sigmoid activation
- **Output:** continuous fatigue score 0.0 (fresh) → 1.0 (high injury risk)
- **Training datasets:** DUO-GAIT (fatigue conditions), Camargo (multi-activity lower limb biomechanics)

---

## Gait Symmetry Index (GSI)

```
GSI = 1 − ( |Left_metric − Right_metric| / ((Left_metric + Right_metric) / 2) )
```

- GSI of **1.0** = perfect symmetry
- GSI **below 0.85** = clinically significant asymmetry → triggers alert
- Computed per metric (heel force, midfoot force, forefoot force) and displayed as a composite score with trend line in the app

---

## Alert Thresholds

| Condition | Action |
|-----------|--------|
| Fatigue score > 0.70 | Amber alert to athlete |
| Fatigue score > 0.85 | Red alert, push notification to coach |
| GSI < 0.85 on any metric | Asymmetry alert |
| Heel loading rate > 70 BW/s | Stress fracture risk flag |

---

## Mobile App (React Native)

- **Platform:** Cross-platform iOS + Android
- **BLE library:** `react-native-ble-plx` (manages all 3 simultaneous connections)
- **TFLite library:** `tflite-react-native` (runs CNN + LSTM on-device)

### Screens

| Screen | Description |
|--------|-------------|
| **Live Dashboard** | 8-zone foot pressure heatmap (SVG, colour-mapped), GSI score + sparkline, fatigue score bar, HR, breathing rate |
| **Coach View** | Multi-athlete monitor, receives FCM push alerts via WiFi |
| **Post-Run Report** | GSI over time, loading rate trend, fatigue curve, HR/RR data, actionable text recommendations |

- **Backend:** Firebase Realtime Database (live sync) + Firebase Cloud Messaging (coach push notifications)
- **Multimodal injury risk score:** weighted fusion of GSI + fatigue score + HR + RR into a single composite 0–100 score

---

## ML Pipeline (Python, in `/ml/` Directory)

- **Language:** Python 3.10+
- **Approved libraries:** `tensorflow`, `numpy`, `scipy`, `pandas`, `scikit-learn`, `optuna`, `matplotlib`, `tflite-runtime`
- **Training runs on:** Google Colab (GPU) or local machine

### Workflow

1. Data preprocessing → `/ml/data/processed/`
2. Feature extraction → stride segmentation + 9-feature vectors
3. CNN training with Optuna hyperparameter search (30 trials)
4. LSTM training with early stopping (`patience=10`)
5. Evaluation: precision, recall, F1 vs Scherpereel baseline
6. TFLite export with INT8 post-training quantisation
7. Fine-tuning on experiment recordings (transfer learning)

---

## Repository Structure

```
smart-insole/
├── ml/
│   ├── data/
│   │   ├── raw/
│   │   └── processed/
│   ├── preprocessing/
│   ├── models/
│   │   ├── cnn/
│   │   └── lstm/
│   ├── training/
│   ├── evaluation/
│   └── tflite_export/
├── firmware/
│   ├── insole/          ← ESP32-C3 #1
│   ├── knee/            ← ESP32-C3 #2
│   └── vest/            ← ESP32-C3 #3
├── app/
│   └── src/
│       ├── ble/
│       ├── inference/
│       ├── screens/
│       └── backend/
├── .antigravityignore
├── .gitignore
└── AGENTS.md            ← this file
```

---

## File Ownership (Two-Person Team)

| Owner | Directories |
|-------|-------------|
| **Person A** | `/ml/` — all data pipeline, model training, TFLite export |
| **Person B** | `/firmware/` — all three ESP32-C3 codebases; `/app/` — React Native app |
| **Shared** | `/backend/` Firebase config, `AGENTS.md`, repo-level config |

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
