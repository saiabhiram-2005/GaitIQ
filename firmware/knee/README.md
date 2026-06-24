# Knee Module — ESP32-C3 Firmware README

## Device Overview

| Property     | Value                                         |
|-------------|-----------------------------------------------|
| MCU          | ESP32-C3                                      |
| IMU          | MPU-6050 (I2C)                                |
| BLE Name     | `INSOLE_KNEE`                                 |
| Service UUID | `6E400001-B5A3-F393-E0A9-E50E24DCCA9E`       |
| Char UUID    | `6E400003-B5A3-F393-E0A9-E50E24DCCA9E`       |
| Packet size  | 28 bytes, little-endian                       |
| Notify rate  | Per stride event (~2 Hz at normal cadence)    |
| Serial baud  | 115200                                        |

---

## Pinout Diagram

```
ESP32-C3 DevKit
                    ┌──────────────────┐
              3.3V  │ 3V3          GND │  GND
               GND  │ GND          5V  │  5V
         (SDA) IO8  │ IO8   ←→  SDA   │──── MPU-6050 SDA
         (SCL) IO9  │ IO9   ←→  SCL   │──── MPU-6050 SCL
         LED builtin │ IO8 (check board)│
                    └──────────────────┘

MPU-6050 wiring:
  VCC  → 3.3V (NOT 5V)
  GND  → GND
  SDA  → GPIO 8
  SCL  → GPIO 9
  AD0  → GND  (sets I2C address to 0x68)
  INT  → Not connected

Physical placement:
  Mount flat against the lateral knee, sensor Z-axis pointing upward.
  Tighten strap so the board does not slide during running.
```

---

## Required Arduino Libraries

Install via Arduino Library Manager (Tools → Manage Libraries):

| Library               | Version   | Install Name           |
|-----------------------|-----------|------------------------|
| **NimBLE-Arduino**    | ≥ 1.4.0   | `NimBLE-Arduino`       |
| **Wire**              | Built-in  | (no install needed)    |

> **Why NimBLE?** NimBLE uses ~50% less flash and RAM than the default
> ESP-IDF BLE stack, leaving more room for sensor buffers and filter math.

---

## Flash Instructions

### 1. Board Setup (one-time)

1. Open Arduino IDE → File → Preferences
2. Add to "Additional boards manager URLs":
   ```
   https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
   ```
3. Tools → Board → Boards Manager → search "esp32" → install **esp32 by Espressif Systems** ≥ 2.0.9

### 2. Board Selection

```
Tools → Board → ESP32 Arduino → ESP32C3 Dev Module
Tools → Upload Speed → 921600
Tools → Flash Mode → QIO
Tools → Flash Frequency → 80MHz
Tools → Partition Scheme → Default 4MB with spiffs
Tools → Core Debug Level → None
Tools → Port → /dev/cu.usbserial-XXXX  (your port)
```

### 3. Sketch folder structure

Before compiling, copy shared files into the sketch folder:

```
firmware/knee/
├── knee_firmware.ino     ← this file
├── config.h              ← copied from firmware/shared/
├── MadgwickFilter.h      ← copied from firmware/shared/
└── MadgwickFilter.cpp    ← copied from firmware/shared/
```

### 4. Compile and flash

1. Open `knee_firmware.ino` in Arduino IDE
2. Press **Upload** (Ctrl+U / Cmd+U)
3. If you see "Connecting..." hold the BOOT button until upload starts

---

## Serial Monitor Output

Open Serial Monitor at **115200 baud**, set line ending to "Newline":

```
===== INSOLE_KNEE Firmware v1.0 =====
[MPU] Initialised OK
[CAL] Hold still for 1 second — calibrating...
[CAL] Offsets: ax=12 ay=-8 az=-45 | gx=3 gy=-2 gz=1
[BLE] Advertising as 'INSOLE_KNEE'
[BLE] Service UUID:  6E400001-B5A3-F393-E0A9-E50E24DCCA9E
[BLE] Char UUID:     6E400003-B5A3-F393-E0A9-E50E24DCCA9E

(After each detected stride:)
STRIDE|flex:162.3|valg:2.1|shock:4.87|cad:168.4|var:0.025

(When phone connects:)
[BLE] Client connected
```

---

## Verifying It Works

### Step 1 — Serial output
- Open Serial Monitor immediately after flashing
- Walk/jog while wearing the device
- You should see `STRIDE|...` lines every ~0.35–0.6 seconds

### Step 2 — BLE scan
Use **nRF Connect** (iOS/Android):
1. Scan → find `INSOLE_KNEE`
2. Connect → Services → `6E400001-...`
3. Enable notifications on `6E400003-...`
4. Walk — you should see 28-byte hex values updating per stride

### Step 3 — App integration
Set `DATA_MODE = 'BLE'` in `app/src/services/useSimData.ts` and run the app.
The Live Dashboard should show updating knee metrics.

---

## Troubleshooting

| Symptom                           | Fix                                                      |
|-----------------------------------|----------------------------------------------------------|
| Upload fails: "Connecting..."     | Hold BOOT button during upload start                     |
| MPU init failed                   | Check SDA/SCL wiring; confirm AD0 → GND                  |
| No stride events                  | Lower `HEEL_STRIKE_THRESHOLD_G` (try 2.0) or re-calibrate|
| BLE not visible in scan           | Check `NimBLE-Arduino` library is installed              |
| App cannot connect                | Confirm UUID strings match exactly (case-insensitive OK) |
