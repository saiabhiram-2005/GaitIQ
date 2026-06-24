/**
 * knee_firmware.ino — ESP32-C3 Knee Module Firmware
 * ===================================================
 * Device:       ESP32-C3 #1 (Knee Module)
 * IMU:          MPU-6050 via I2C (SDA=8, SCL=9)
 * BLE Service:  "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
 * BLE Char:     "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"  (Notify)
 * Device Name:  "INSOLE_KNEE"
 * Stack:        NimBLE-Arduino
 *
 * BLE Packet (28 bytes, little-endian):
 * ┌──────────┬────────────────────┬──────────────────────────┐
 * │ Bytes    │ Field              │ Type                     │
 * ├──────────┼────────────────────┼──────────────────────────┤
 * │  0 –  3  │ knee_flexion_deg   │ float (little-endian)    │
 * │  4 –  7  │ knee_valgus_deg    │ float (little-endian)    │
 * │  8 – 11  │ knee_impact_shock_g│ float (little-endian)    │
 * │ 12 – 15  │ cadence_spm        │ float (little-endian)    │
 * │ 16 – 19  │ stride_variability │ float (little-endian)    │
 * │ 20 – 23  │ stride_index       │ uint32 (little-endian)   │
 * │ 24 – 27  │ timestamp_ms       │ uint32 (little-endian)   │
 * └──────────┴────────────────────┴──────────────────────────┘
 *
 * Required Arduino Libraries:
 *   NimBLE-Arduino  ≥ 1.4.0
 *   Wire            (built-in)
 *
 * Serial output (115200 baud):
 *   "STRIDE|flex:XX.X|valg:XX.X|shock:X.XX|cad:XXX.X|var:X.XXX"
 */

#include <Wire.h>
#include <NimBLEDevice.h>
#include <NimBLEServer.h>
#include <NimBLEUtils.h>

// ─── Shared firmware configuration ──────────────────────────────────────────
// Copy config.h and MadgwickFilter.h/.cpp into this sketch's folder,
// or add firmware/shared/ to Arduino extra libraries path.
#include "../shared/config.h"
#include "../shared/MadgwickFilter.h"

// ─── BLE UUIDs ───────────────────────────────────────────────────────────────
#define KNEE_SERVICE_UUID  "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define KNEE_CHAR_UUID     "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"
#define DEVICE_NAME        "INSOLE_KNEE"

// ─── MPU-6050 Register Map ───────────────────────────────────────────────────
#define MPU_REG_PWR_MGMT_1  0x6B
#define MPU_REG_GYRO_CONFIG 0x1B
#define MPU_REG_ACCEL_CONFIG 0x1C
#define MPU_REG_CONFIG      0x1A
#define MPU_REG_ACCEL_XOUT  0x3B  // first of 14 consecutive bytes
#define MPU_REG_GYRO_XOUT   0x43

// ─── Sensor scaling constants ─────────────────────────────────────────────────
// Gyro ±2000°/s → sensitivity 16.4 LSB/(°/s)
#define GYRO_SCALE   (1.0f / 16.4f)   // raw → deg/s
#define DEG_TO_RAD   (M_PI / 180.0f)
// Accel ±8g → sensitivity 4096 LSB/g
#define ACCEL_SCALE  (1.0f / 4096.0f) // raw → g

// ─── Gait detection parameters ───────────────────────────────────────────────
#define HEEL_STRIKE_THRESHOLD_G  2.5f  // accel-Z peak to qualify as heel strike
#define HEEL_STRIKE_MIN_SAMPLES  3     // consecutive samples above threshold
#define STRIDE_HISTORY_SIZE      10    // rolling window for variability calc

// ─── Built-in LED ────────────────────────────────────────────────────────────
#define LED_PIN  8   // ESP32-C3 built-in LED (check your board variant)

// ─── Globals ─────────────────────────────────────────────────────────────────
MadgwickFilter     filter(MADGWICK_BETA);
NimBLEServer*      pServer       = nullptr;
NimBLECharacteristic* pCharacteristic = nullptr;
bool               deviceConnected   = false;

// Calibration offsets (raw ADC units)
int16_t accelOffset[3] = {0, 0, 0};
int16_t gyroOffset[3]  = {0, 0, 0};

// Gait event state
uint8_t  aboveThresholdCount = 0;
bool     inHeelStrike        = false;
uint32_t lastStrikeMs        = 0;
uint32_t strideIndex         = 0;

// Rolling stride intervals for variability
float    strideIntervals[STRIDE_HISTORY_SIZE] = {0};
uint8_t  intervalHead  = 0;
uint8_t  intervalCount = 0;

// Captured features at last heel strike
float knee_flexion_deg     = 0.0f;
float knee_valgus_deg      = 0.0f;
float knee_impact_shock_g  = 0.0f;
float cadence_spm          = 0.0f;
float stride_variability   = 0.0f;

// Loop timing
uint32_t lastLoopUs = 0;
const float DT = 1.0f / SAMPLE_RATE_HZ;

// ─── BLE Server Callbacks ────────────────────────────────────────────────────
class ServerCallbacks : public NimBLEServerCallbacks {
    void onConnect(NimBLEServer* pServer) override {
        deviceConnected = true;
        digitalWrite(LED_PIN, HIGH);
        Serial.println("[BLE] Client connected");
    }
    void onDisconnect(NimBLEServer* pServer) override {
        deviceConnected = false;
        digitalWrite(LED_PIN, LOW);
        Serial.println("[BLE] Client disconnected — restarting advertising");
        NimBLEDevice::startAdvertising();
    }
};

// ─── MPU-6050 I2C helpers ─────────────────────────────────────────────────────

static bool mpu_write_reg(uint8_t reg, uint8_t value) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(reg);
    Wire.write(value);
    return Wire.endTransmission() == 0;
}

static bool mpu_read_raw(int16_t* ax, int16_t* ay, int16_t* az,
                          int16_t* gx, int16_t* gy, int16_t* gz) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(MPU_REG_ACCEL_XOUT);
    if (Wire.endTransmission(false) != 0) return false;

    Wire.requestFrom((uint8_t)MPU_ADDR, (uint8_t)14);
    if (Wire.available() < 14) return false;

    *ax = (int16_t)(Wire.read() << 8 | Wire.read());
    *ay = (int16_t)(Wire.read() << 8 | Wire.read());
    *az = (int16_t)(Wire.read() << 8 | Wire.read());
    Wire.read(); Wire.read(); // skip temperature bytes
    *gx = (int16_t)(Wire.read() << 8 | Wire.read());
    *gy = (int16_t)(Wire.read() << 8 | Wire.read());
    *gz = (int16_t)(Wire.read() << 8 | Wire.read());
    return true;
}

/**
 * Initialise MPU-6050 with retry logic.
 * Returns true on success, false after 3 failed attempts.
 */
static bool mpu_init() {
    for (int attempt = 0; attempt < 3; attempt++) {
        bool ok = true;
        ok &= mpu_write_reg(MPU_REG_PWR_MGMT_1,  0x00); // wake up
        delay(100);
        ok &= mpu_write_reg(MPU_REG_GYRO_CONFIG,  0x18); // ±2000°/s
        ok &= mpu_write_reg(MPU_REG_ACCEL_CONFIG, 0x10); // ±8g
        ok &= mpu_write_reg(MPU_REG_CONFIG,       0x03); // DLPF 42Hz

        if (ok) {
            Serial.println("[MPU] Initialised OK");
            return true;
        }
        Serial.printf("[MPU] Init attempt %d failed — retrying\n", attempt + 1);
        delay(200);
    }
    Serial.println("[MPU] Init FAILED after 3 attempts");
    return false;
}

/**
 * Collect 100 still samples to compute calibration offsets.
 * Device must be completely still for 1 second during this call.
 */
static void mpu_calibrate() {
    Serial.println("[CAL] Hold still for 1 second — calibrating...");
    int32_t sumAx = 0, sumAy = 0, sumAz = 0;
    int32_t sumGx = 0, sumGy = 0, sumGz = 0;
    int     n = 0;
    uint32_t start = millis();

    while (millis() - start < 1000) {
        int16_t ax, ay, az, gx, gy, gz;
        if (mpu_read_raw(&ax, &ay, &az, &gx, &gy, &gz)) {
            sumAx += ax; sumAy += ay; sumAz += az;
            sumGx += gx; sumGy += gy; sumGz += gz;
            n++;
        }
        delay(10);
    }

    if (n > 0) {
        accelOffset[0] = sumAx / n;
        accelOffset[1] = sumAy / n;
        // Z-axis: remove 1g (4096 raw units for ±8g range) for gravity
        accelOffset[2] = sumAz / n - 4096;
        gyroOffset[0]  = sumGx / n;
        gyroOffset[1]  = sumGy / n;
        gyroOffset[2]  = sumGz / n;
    }

    Serial.printf("[CAL] Offsets: ax=%d ay=%d az=%d | gx=%d gy=%d gz=%d\n",
                  accelOffset[0], accelOffset[1], accelOffset[2],
                  gyroOffset[0],  gyroOffset[1],  gyroOffset[2]);
}

// ─── Stride variability calculation ──────────────────────────────────────────

static void push_interval(float interval_s) {
    strideIntervals[intervalHead % STRIDE_HISTORY_SIZE] = interval_s;
    intervalHead++;
    if (intervalCount < STRIDE_HISTORY_SIZE) intervalCount++;
}

static float compute_variability() {
    if (intervalCount < 2) return 0.0f;
    float sum = 0.0f;
    for (uint8_t i = 0; i < intervalCount; i++) sum += strideIntervals[i];
    float mean = sum / intervalCount;
    float var = 0.0f;
    for (uint8_t i = 0; i < intervalCount; i++) {
        float d = strideIntervals[i] - mean;
        var += d * d;
    }
    return sqrtf(var / intervalCount);
}

// ─── BLE packet sender ────────────────────────────────────────────────────────

/**
 * Pack and send a 28-byte little-endian BLE notification.
 * Called once per detected stride.
 *
 * Packet layout (see file header):
 *   [0-3]   knee_flexion_deg   float LE
 *   [4-7]   knee_valgus_deg    float LE
 *   [8-11]  knee_impact_shock_g float LE
 *   [12-15] cadence_spm        float LE
 *   [16-19] stride_variability  float LE
 *   [20-23] stride_index        uint32 LE
 *   [24-27] timestamp_ms        uint32 LE
 */
static void send_ble_packet() {
    if (!deviceConnected || pCharacteristic == nullptr) return;

    uint8_t packet[28];
    uint32_t ts = millis();

    memcpy(&packet[0],  &knee_flexion_deg,     4);
    memcpy(&packet[4],  &knee_valgus_deg,       4);
    memcpy(&packet[8],  &knee_impact_shock_g,   4);
    memcpy(&packet[12], &cadence_spm,            4);
    memcpy(&packet[16], &stride_variability,     4);
    memcpy(&packet[20], &strideIndex,            4);
    memcpy(&packet[24], &ts,                     4);

    pCharacteristic->setValue(packet, sizeof(packet));
    pCharacteristic->notify();
}

// ─── Arduino setup ───────────────────────────────────────────────────────────

void setup() {
    Serial.begin(115200);
    while (!Serial) delay(10);

    Serial.println("\n===== INSOLE_KNEE Firmware v1.0 =====");

    // LED
    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);

    // I2C
    Wire.begin(SDA_PIN, SCL_PIN);
    Wire.setClock(400000); // 400 kHz fast mode

    // MPU-6050
    if (!mpu_init()) {
        Serial.println("[ERR] MPU init failed — halting");
        while (true) { delay(1000); }
    }
    mpu_calibrate();

    // NimBLE setup
    NimBLEDevice::init(DEVICE_NAME);
    NimBLEDevice::setPower(ESP_PWR_LVL_P9); // max TX power

    pServer = NimBLEDevice::createServer();
    pServer->setCallbacks(new ServerCallbacks());

    NimBLEService* pService = pServer->createService(KNEE_SERVICE_UUID);
    pCharacteristic = pService->createCharacteristic(
        KNEE_CHAR_UUID,
        NIMBLE_PROPERTY::NOTIFY
    );
    pService->start();

    NimBLEAdvertising* pAdvertising = NimBLEDevice::getAdvertising();
    pAdvertising->addServiceUUID(KNEE_SERVICE_UUID);
    pAdvertising->setScanResponse(true);
    pAdvertising->setMinPreferred(0x06);  // iPhone compatibility
    NimBLEDevice::startAdvertising();

    Serial.printf("[BLE] Advertising as '%s'\n", DEVICE_NAME);
    Serial.println("[BLE] Service UUID:  " KNEE_SERVICE_UUID);
    Serial.println("[BLE] Char UUID:     " KNEE_CHAR_UUID);

    lastLoopUs = micros();
}

// ─── Arduino loop ────────────────────────────────────────────────────────────

void loop() {
    // Enforce 100 Hz timing
    uint32_t now = micros();
    if (now - lastLoopUs < (uint32_t)(1000000 / SAMPLE_RATE_HZ)) return;
    lastLoopUs = now;

    // ── Read IMU ───────────────────────────────────────────────
    int16_t rawAx, rawAy, rawAz, rawGx, rawGy, rawGz;
    if (!mpu_read_raw(&rawAx, &rawAy, &rawAz, &rawGx, &rawGy, &rawGz)) {
        // Read failure — attempt reinit
        Serial.println("[MPU] Read failed — attempting reinit");
        if (!mpu_init()) delay(500);
        return;
    }

    // Apply calibration offsets
    rawAx -= accelOffset[0]; rawAy -= accelOffset[1]; rawAz -= accelOffset[2];
    rawGx -= gyroOffset[0];  rawGy -= gyroOffset[1];  rawGz -= gyroOffset[2];

    // Convert to physical units
    float ax = rawAx * ACCEL_SCALE;  // g
    float ay = rawAy * ACCEL_SCALE;
    float az = rawAz * ACCEL_SCALE;
    float gx = rawGx * GYRO_SCALE * DEG_TO_RAD;  // rad/s
    float gy = rawGy * GYRO_SCALE * DEG_TO_RAD;
    float gz = rawGz * GYRO_SCALE * DEG_TO_RAD;

    // ── Madgwick filter ────────────────────────────────────────
    filter.update(gx, gy, gz, ax, ay, az, DT);

    // ── Gait event detection — heel strike from accel-Z ───────
    float accelMag = sqrtf(ax * ax + ay * ay + az * az);

    if (az > HEEL_STRIKE_THRESHOLD_G) {
        aboveThresholdCount++;
    } else {
        aboveThresholdCount = 0;
        inHeelStrike = false;
    }

    // Trigger once per heel strike (not every sample above threshold)
    if (aboveThresholdCount >= HEEL_STRIKE_MIN_SAMPLES && !inHeelStrike) {
        inHeelStrike = true;
        uint32_t nowMs = millis();
        strideIndex++;

        // Capture Euler angles at heel strike
        knee_flexion_deg    = filter.getPitch();
        knee_valgus_deg     = filter.getRoll();
        knee_impact_shock_g = accelMag;

        // Cadence and variability from inter-strike interval
        if (lastStrikeMs > 0) {
            float interval_s = (nowMs - lastStrikeMs) / 1000.0f;
            // Guard against unrealistic intervals (< 0.3s or > 2s)
            if (interval_s > 0.3f && interval_s < 2.0f) {
                push_interval(interval_s);
                cadence_spm        = 60.0f / interval_s;
                stride_variability = compute_variability();

                // Send BLE notification
                send_ble_packet();

                // Debug output
                Serial.printf(
                    "STRIDE|flex:%.1f|valg:%.1f|shock:%.2f|cad:%.1f|var:%.3f\n",
                    knee_flexion_deg, knee_valgus_deg,
                    knee_impact_shock_g, cadence_spm, stride_variability
                );
            }
        }

        lastStrikeMs = nowMs;
    }
}
