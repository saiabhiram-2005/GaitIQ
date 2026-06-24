# Chest Vest Module — ESP32-C3 Firmware README

## Device Overview

| Property     | Value                                         |
|-------------|-----------------------------------------------|
| MCU          | ESP32-C3                                      |
| IMU          | MPU-6050 (I2C), horizontal chest mount        |
| BLE Name     | `INSOLE_VEST`                                 |
| Service UUID | `12345678-1234-1234-1234-123456789ABC`        |
| Char UUID    | `12345678-1234-1234-1234-123456789ABD`        |
| Packet size  | 24 bytes, little-endian                       |
| Notify rate  | 20 Hz (every 50 ms), continuous               |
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

Physical placement (CRITICAL):
  Mount the board flat (horizontal) on the UPPER CHEST / sternum.
  
  Axis orientation after mounting:
    X-axis → points FORWARD (toward athlete's face)
    Y-axis → points LEFT
    Z-axis → points UP
    
  If the board is upside down:
    X-axis → points BACKWARD (negate forward_lean readings)
    
  Secure tightly so the board does not shift or bounce independently
  from the athlete's torso. Use elastic bandage or vest pocket.
  
  Calibration note:
    The athlete must STAND UPRIGHT AND STILL for 1 second after
    power-on before the calibration window finishes. This captures
    the zero-reference angles for lean and tilt.
```

---

## Required Arduino Libraries

| Library               | Version   | Install Name           |
|-----------------------|-----------|------------------------|
| **NimBLE-Arduino**    | ≥ 1.4.0   | `NimBLE-Arduino`       |
| **Wire**              | Built-in  | (no install needed)    |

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

```
firmware/vest/
├── vest_firmware.ino     ← this file
├── config.h              ← copied from firmware/shared/
├── MadgwickFilter.h      ← copied from firmware/shared/
└── MadgwickFilter.cpp    ← copied from firmware/shared/
```

### 4. Startup sequence

After flashing, the device follows this sequence:
1. `[MPU] Initialised OK`
2. `[CAL] Stand upright and still for 1 second...` → **athlete stands still**
3. `[CAL] Offsets: ax=... | gx=...` — raw sensor offsets captured
4. `[CAL] Converging orientation filter...` — 2s Madgwick warmup
5. `[CAL] Zero reference: pitch=X.XX° roll=X.XX°` — standing reference locked
6. `[BLE] Advertising as 'INSOLE_VEST'`
7. Continuous `VEST|...` lines at 20 Hz

---

## Serial Monitor Output

Open Serial Monitor at **115200 baud**:

```
===== INSOLE_VEST Firmware v1.0 =====
[MPU] Initialised OK
[CAL] Stand upright and still for 1 second...
[CAL] Offsets: ax=-5 ay=11 az=-38 | gx=2 gy=-3 gz=1
[CAL] Converging orientation filter...
[CAL] Zero reference: pitch=-1.23° roll=0.45°
[BLE] Advertising as 'INSOLE_VEST'
[BLE] Service UUID:  12345678-1234-1234-1234-123456789ABC
[BLE] Char UUID:     12345678-1234-1234-1234-123456789ABD

(Continuous at 20 Hz:)
VEST|lean:7.3|tilt:1.82|bounce:0.81|sway:14.2|var:0.823
VEST|lean:7.1|tilt:1.91|bounce:0.79|sway:15.7|var:0.831
...
```

---

## Field Descriptions

| Field               | Units | Description                                      |
|--------------------|-------|--------------------------------------------------|
| `forward_lean_deg`  | °     | Trunk forward tilt relative to standing reference. 5–10° = elite runner. Increases with fatigue (slumping) |
| `lateral_tilt_deg`  | °     | Absolute lateral trunk sway. Always ≥ 0. Increases with fatigue |
| `vertical_bounce_g` | g     | Peak-to-peak accel-Z over last 10 samples. 0.6–1.0g typical at race pace |
| `trunk_sway_rate_dps` | °/s  | Instantaneous rate of lateral angular motion. Increases with fatigue |
| `lean_variability`  | °     | Std of forward lean over last 20 samples. Smooth = consistent form |

---

## Verifying It Works

### Step 1 — Serial output
- Open Serial Monitor immediately after flashing
- Run/walk wearing the vest
- Serial lines should appear 20× per second with realistic values

### Step 2 — BLE scan with nRF Connect
1. Scan → find `INSOLE_VEST`
2. Connect → Services → `12345678-...`
3. Enable notifications on `12345678-...-ABD`
4. Walk — you should see 24-byte hex values updating at 20 Hz

### Step 3 — Calibration validation
- `forward_lean_deg` should read ~0° when standing perfectly upright
- `forward_lean_deg` should read ~7–10° when running at race pace
- `lateral_tilt_deg` should increase when deliberately swaying sideways

---

## Troubleshooting

| Symptom                                  | Fix                                                     |
|------------------------------------------|---------------------------------------------------------|
| Upload fails "Connecting..."             | Hold BOOT button during upload start                    |
| MPU init failed                          | Check SDA/SCL wiring; confirm AD0 → GND                 |
| `forward_lean_deg` reads backwards (negative when leaning forward) | Board is mounted upside down; flip 180° |
| Very large tilt values at rest           | Re-run calibration — ensure athlete was STILL at startup|
| BLE not visible in scan                  | Check `NimBLE-Arduino` library version ≥ 1.4.0          |
| Serial shows `MPU Read failed` loops     | I2C bus issue; reduce `Wire.setClock()` to 100000       |
