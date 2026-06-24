# GaitIQ — AI-Powered Biomechanics & Overuse Injury Prediction

GaitIQ is a real-time, AI-powered wearable system designed to monitor athletic biomechanics and predict fatigue-driven movement deterioration. By utilizing a dual-sensor IMU setup (Knee and Chest), GaitIQ captures complex kinematic data, runs an on-device LSTM model, and provides live, actionable feedback to both athletes and coaches to prevent overuse injuries like IT Band Syndrome and stress fractures.

## 🚀 Features

- **Dual-IMU Hardware Setup**: Custom ESP32-C3 modules placed at the knee and chest (vest) capturing 20Hz/10Hz high-resolution spatial data.
- **BLE 5.0 Connectivity**: Event-driven Bluetooth Low Energy communication that seamlessly feeds real-time telemetry to the mobile device.
- **On-Device ML Inference**: TensorFlow Lite LSTM models quantify fatigue progression and compute a continuous injury risk score natively on iOS/Android.
- **Dynamic React Native UI**: A beautifully crafted Expo app featuring dynamic visualizations, fatigue rings, live body posture overlays, and a glassmorphism design system.
- **Cloud Synchronization**: Integrated with Supabase for persistent authentication, session history tracking, real-time database storage, and Trend Analysis.
- **Coach Dashboard**: Multi-athlete monitoring capable of receiving real-time asynchronous risk alerts and symmetry deviation warnings.

## 📱 Mobile App (React Native)

The mobile application is the core hub of GaitIQ. Built with React Native and Expo, it acts as the single BLE central.

- **Stack**: Expo, React Native, Zustand (State Management), React Navigation.
- **Backend**: Supabase (PostgreSQL, Auth, RLS).
- **Key Screens**: 
  - **Dashboard**: High-level overview, daily insights, and quick session start.
  - **Live Session**: Real-time streaming of GSI (Gait Symmetry Index), Cadence, Forward Lean, and Fatigue Score.
  - **Analysis & Trends**: Historical tracking with gating mechanisms (e.g., 10-session requirement for deep trend analysis).
  - **Profile**: Athlete/Coach role management and session history logs.

### Running the App Locally

1. Install dependencies:
   ```bash
   cd app
   npm install
   ```
2. Set up environment variables (copy `.env.example` to `.env` and fill in your Supabase credentials).
3. Start the Expo development server:
   ```bash
   npx expo start
   ```
4. Run on an iOS device using Expo Go, or build natively using `npx expo prebuild`.

## ⚙️ Hardware & Firmware

The system relies on two ESP32-C3 microcontrollers connected to MPU-6050 IMUs.

- **Knee Module**: Uses a Madgwick filter to extract pitch (knee flexion) and roll (knee valgus). Detects heel strikes from accel-Z thresholds and sends a 28-byte little-endian BLE packet per stride.
- **Chest Vest Module**: Mounted horizontally, calibrating zero-reference at startup. Continuously streams forward lean, lateral tilt, and trunk sway in a 24-byte packet at 20Hz.

*Firmware source code can be found in the `/firmware` directory.*

## 🧠 Machine Learning

The Phase 1 MVP utilizes an LSTM (Long Short-Term Memory) network to detect fatigue progression based on a 10-feature input vector over a rolling window of 30 consecutive strides.

- **Features include**: Knee Flexion, Knee Valgus, Knee Impact Shock, Cadence, Stride Variability, Forward Lean, Lateral Tilt, Vertical Bounce, Trunk Sway Rate, and Lean Variability.
- **Training**: Performed using the DUO-GAIT dataset for pretraining, outputting a continuous fatigue score from 0.0 (fresh) to 1.0 (high injury risk).
- **Deployment**: Exported via TFLite with INT8 post-training quantization for optimal on-device performance.

*ML pipelines, training scripts, and TFLite exports can be found in the `/ml` directory.*

## 🔌 Simulation Server

For software development without the hardware, a WebSocket simulation server is provided.

```bash
cd server/sim
npm install
npm start
```

Toggle `DATA_MODE` in `app/src/services/useSimData.ts` to `'WEBSOCKET'` to receive simulated stride data, or to `'BLE'` for production hardware.

## 🗄️ Database Schema

The backend uses a Supabase PostgreSQL database with the following core tables:
- `profiles`: Tied to `auth.users`, handles roles (athlete/coach) and user metadata.
- `sessions`: Stores aggregated session metrics (avg cadence, peak fatigue, duration).
- `strides`: Batch-inserted chronological stride data for post-run replay and deep analysis.

## 🤝 Project Structure

```
GaitIQ/
├── app/               # React Native (Expo) mobile application
├── firmware/          # ESP32-C3 Arduino IDE code for Knee and Vest modules
├── ml/                # Python pipeline for data prep, LSTM training, and TFLite
├── server/            # WebSocket sim server for frontend development
└── ...
```

## 📄 License
This project is proprietary and intended for the IDP2026 presentation.