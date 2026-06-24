# Project Overview & Implementation Summary

This document provides a comprehensive summary of the project's progress from ideation to the current implementation state. It is intended for teammates and AI agents to quickly synchronize their context.

---

## 1. Project Ideation
**Goal:** A real-time, AI-powered wearable system for predicting overuse injuries in athletes by detecting gait asymmetry and fatigue.
- **Target Injuries:** Tibial stress fractures, Plantar fasciitis, and ITB syndrome.
- **Hardware Architecture:** Three physical devices (Insole, Knee, Vest) using ESP32-C3 microcontrollers communicating via BLE 5.0.
- **Central Hub:** A React Native mobile app performing real-time data fusion and ML inference.

---

## 2. Implementation Status

### ✅ Phase 1: ML Pipeline (Completed)
- **Data Preprocessing:** Implemented stride segmentation and feature extraction logic in Python.
- **Fatigue Model:** Developed an LSTM-based fatigue progression detector trained on the DUO-GAIT and Camargo datasets.
- **Architecture:** 2-layer LSTM (64, 32 units) with Dense ReLU output.
- **Quantization:** Exported model to **TFLite INT8** format for on-device mobile inference.
- **Evaluation:** Achieved high precision/recall metrics compared to the Scherpereel baseline.

### ✅ Phase 2: Mobile App Foundation (Completed)
- **Design System:** Established a high-end, data-dense "performance dashboard" aesthetic (dark mode, glassmorphism, Apple-style cards).
- **Navigation:** Configured a robust navigation stack with `react-navigation` (Bottom Tabs + Native Stack).
- **State Management:** Implemented `Zustand` for ultra-fast, global state management of biomechanical metrics and device connection status.
- **Custom Components:**
    - **ActivityRing:** SVG-based circular progress indicators for composite scores.
    - **SymmetryBar:** Dynamic, animated horizontal bars comparing Left vs. Right foot metrics.
    - **SparkLine:** Lightweight SVG-based trend lines for real-time metric visualization.
    - **FitnessCard:** Horizontal carousel for biomechanical educational content.

### ✅ Phase 3: Environment Stabilization (Completed)
- **Native Debugging:** Resolved critical `HostFunction` crashes in Expo Go by identifying and removing incompatible `react-native-reanimated` v4 and `Skia` dependencies.
- **Animation Refactor:** Migrated all layout and UI animations to the standard `Animated` API for maximum stability across physical devices.
- **Network Resolution:** Configured reliable debugging workflows for physical phones via Expo tunneling and hotspot IP forcing.

---

## 3. Current Technical Stack
- **Framework:** React Native (Expo SDK 54)
- **Language:** TypeScript
- **State Management:** Zustand
- **Navigation:** React Navigation (Native Stack + Tabs)
- **Styling:** Vanilla StyleSheet with a unified tokenized Design System.
- **ML Inference:** TFLite (React Native TFLite Runtime)
- **Connectivity:** `react-native-ble-plx` (BLE 5.0)

---

## 4. Total Roadmap (Next Steps)

### 🏃 Immediate Tasks
1. **BLE Integration:** Implement the `BleManager` logic to scan and connect to the three ESP32-C3 peripherals.
2. **Real-Time Data Parsing:** Map incoming 40-byte BLE packets from the hardware to the Zustand store.
3. **In-App Inference:** Load the exported TFLite models (`lstm_fatigue.tflite`) into the app using `tflite-react-native` for real-time risk scoring.

### 📅 Long-Term Goals
1. **CNN Integration:** Implement the Gait Pattern Classifier (CNN) for detecting overpronation and lateral load imbalances.
2. **Firmware Development:** Write the ESP32-C3 C++ code for real-time FSR sampling (100Hz) and on-device feature extraction (9 biomechanical features).
3. **Backend Sync:** Integrate Firebase for cloud data persistence and push notifications to coaches.

---

## 5. Branch & Handoff
- **Main Branch:** Current stable build with the design system and navigation.
- **ML Branch:** (`person-a/ml-*`) Contains the Python training scripts and datasets.
- **Assets:** TFLite models should be placed in `app/assets/models/`.

---

## 6. Technical Specifications

### 📱 Mobile Tech Stack (Frontend)
- **Framework:** React Native / Expo (SDK 54.0.0)
- **Engine:** Hermes (optimised JS engine)
- **State Management:** Zustand (atomic, reactive global state)
- **Navigation:** React Navigation (@react-navigation/native-stack, @react-navigation/bottom-tabs)
- **Visualisation:**
    - `react-native-svg`: For all custom biomechanical heatmaps and charts.
    - `react-native-chart-kit`: For lightweight trend graphs.
    - `Lucide / Feather Icons`: For semantic UI feedback.
- **Hardware Interface:** `react-native-ble-plx` (Low-level BLE management)
- **On-Device AI:** `tflite-react-native` (Native TFLite interpreter)

### 🧠 Machine Learning Stack
- **Languages:** Python 3.10+
- **Deep Learning Framework:** TensorFlow 2.x / Keras
- **On-Device Optimization:** TFLite with **INT8 Post-Training Quantisation**
- **Data Engineering:** `numpy`, `pandas`, `scipy` (for signal processing and biomechanical feature extraction)
- **Model Tuning:** `Optuna` (Automated hyperparameter search)
- **Evaluation:** `scikit-learn` (Precision, Recall, F1, Confusion Matrices)

### 🔌 Hardware & Firmware
- **Microcontrollers:** 3× ESP32-C3 (RISC-V architecture)
- **Connectivity:** Bluetooth Low Energy (BLE 5.0)
- **Sensors:**
    - **Insole:** 8× FSR (Force Sensing Resistor) + MPU-6050 (6-axis IMU)
    - **Knee:** MPU-6050 IMU
    - **Vest:** MAX30102 (PPG Heart Rate/SpO2) + MPX5010 (Pressure sensor)
- **I/O Protocols:** I2C, ADC (12-bit)

### 📊 Datasets (External Components)
- **Gait Classification:** UNB StepUP-P150, Ferber Running Injury Clinic (1,798 subjects)
- **Fatigue Prediction:** DUO-GAIT (multimodal fatigue dataset), Camargo (lower limb biomechanics)

### ☁️ Backend & Infrastructure
- **Real-time Database:** Firebase Realtime Database (for athlete-to-coach data sync)
- **Messaging:** Firebase Cloud Messaging (FCM) for real-time injury risk alerts.
- **Auth:** Firebase Authentication (planned).

---
*Created on: May 7, 2026*
