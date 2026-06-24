/**
 * vest_firmware.ino — ESP32-C3 Chest Vest Firmware
 * ==================================================
 * Device:       ESP32-C3 #2 (Chest Vest / Trunk Module)
 * IMU:          MPU-6050 via I2C (SDA=8, SCL=9)
 *               Mounted horizontally on upper chest.
 * BLE Service:  "12345678-1234-1234-1234-123456789ABC"
 * BLE Char:     "12345678-1234-1234-1234-123456789ABD"  (Notify)
 * Device Name:  "INSOLE_VEST"
 * Stack:        NimBLE-Arduino
 *
 * IMU Axis orientation (chest-mounted, horizontal):
 *   X → forward (pitch = forward lean, positive = leaning forward)
 *   Y → left    (roll  = lateral tilt, positive = tilting right)
 *   Z → up      (accel Z ≈ 1g when standing still)
 *
 * BLE Packet (24 bytes, little-endian):
 * ┌──────────┬──────────────────────┬───────────────────────────┐
 * │ Bytes    │ Field                │ Type                      │
 * ├──────────┼──────────────────────┼───────────────────────────┤
 * │  0 –  3  │ forward_lean_deg     │ float (little-endian)     │
 * │  4 –  7  │ lateral_tilt_deg     │ float (little-endian)     │
 * │  8 – 11  │ vertical_bounce_g    │ float (little-endian)     │
 * │ 12 – 15  │ trunk_sway_rate_dps  │ float (little-endian)     │
 * │ 16 – 19  │ lean_variability     │ float (little-endian)     │
 * │ 20 – 23  │ timestamp_ms         │ uint32 (little-endian)    │
 * └──────────┴──────────────────────┴───────────────────────────┘
 *
 * Required Arduino Libraries:
 *   NimBLE-Arduino  ≥ 1.4.0
 *   Wire            (built-in)
 *
 * Serial output (115200 baud):
 *   "VEST|lean:XX.X|tilt:X.XX|bounce:X.XX|sway:XX.X|var:X.XXX"
 *
 * Notify rate: 20 Hz (every 50 ms) — continuous, not event-driven.
 */

#include <Wire.h>
#include <NimBLEDevice.h>
#include <NimBLEServer.h>
#include <NimBLEUtils.h>

// ─── Shared firmware configuration ──────────────────────────────────────────
#include "../shared/config.h"
#include "../shared/MadgwickFilter.h"

// ─── BLE UUIDs ───────────────────────────────────────────────────────────────
#define VEST_SERVICE_UUID  "12345678-1234-1234-1234-123456789ABC"
#define VEST_CHAR_UUID     "12345678-1234-1234-1234-123456789ABD"
#define DEVICE_NAME        "INSOLE_VEST"

// ─── MPU-6050 Register Map ───────────────────────────────────────────────────
#define MPU_REG_PWR_MGMT_1   0x6B
#define MPU_REG_GYRO_CONFIG  0x1B
#define MPU_REG_ACCEL_CONFIG 0x1C
#define MPU_REG_CONFIG       0x1A
#define MPU_REG_ACCEL_XOUT   0x3B

// ─── Sensor scaling ───────────────────────────────────────────────────────────
#define GYRO_SCALE   (1.0f / 16.4f)   // ±2000°/s → deg/s
#define DEG_TO_RAD   (M_PI / 180.0f)
#define ACCEL_SCALE  (1.0f / 4096.0f) // ±8g → g

// ─── Circular buffer for vertical bounce (last 10 accel-Z readings) ──────────
#define BOUNCE_BUF_SIZE 10

// ─── Rolling buffer for lean variability (last 20 pitch readings) ─────────────
#define LEAN_BUF_SIZE 20

// ─── BLE notify rate ─────────────────────────────────────────────────────────
#define VEST_NOTIFY_INTERVAL_MS 50  // 20 Hz

// ─── Built-in LED ────────────────────────────────────────────────────────────
#define LED_PIN 8

// ─── Globals ─────────────────────────────────────────────────────────────────
MadgwickFilter        filter(MADGWICK_BETA);
NimBLEServer*         pServer         = nullptr;
NimBLECharacteristic* pCharacteristic = nullptr;
bool                  deviceConnected = false;

// Calibration offsets (raw ADC)
int16_t accelOffset[3] = {0, 0, 0};
int16_t gyroOffset[3]  = {0, 0, 0};

// Zero-reference angles captured at startup (upright standing position)
float zeroPitch = 0.0f;  // reference forward lean
float zeroRoll  = 0.0f;  // reference lateral tilt

// Circular buffer — accel-Z (for vertical bounce)
float accelZBuf[BOUNCE_BUF_SIZE] = {0};
uint8_t accelZHead = 0;

// Circular buffer — pitch (for lean variability)
float pitchBuf[LEAN_BUF_SIZE] = {0};
uint8_t pitchHead = 0;
bool pitchBufFull = false;

// Computed features (updated every sample, sent at 20 Hz)
float forward_lean_deg    = 0.0f;
float lateral_tilt_deg    = 0.0f;
float vertical_bounce_g   = 0.0f;
float trunk_sway_rate_dps = 0.0f;
float lean_variability    = 0.0f;

// Timing
uint32_t lastLoopUs        = 0;
uint32_t lastNotifyMs      = 0;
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

// ─── MPU-6050 helpers ─────────────────────────────────────────────────────────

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
    Wire.read(); Wire.read(); // skip temperature
    *gx = (int16_t)(Wire.read() << 8 | Wire.read());
    *gy = (int16_t)(Wire.read() << 8 | Wire.read());
    *gz = (int16_t)(Wire.read() << 8 | Wire.read());
    return true;
}

static bool mpu_init() {
    for (int attempt = 0; attempt < 3; attempt++) {
        bool ok = true;
        ok &= mpu_write_reg(MPU_REG_PWR_MGMT_1,   0x00); // wake up
        delay(100);
        ok &= mpu_write_reg(MPU_REG_GYRO_CONFIG,   0x18); // ±2000°/s
        ok &= mpu_write_reg(MPU_REG_ACCEL_CONFIG,  0x10); // ±8g
        ok &= mpu_write_reg(MPU_REG_CONFIG,        0x03); // DLPF 42Hz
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
 * Calibrate accelerometer/gyro offsets AND capture the zero-reference
 * upright standing angles (pitch and roll).
 * Athlete must stand still and upright during this 1-second window.
 */
static void mpu_calibrate_and_zero() {
    Serial.println("[CAL] Stand upright and still for 1 second...");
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
        accelOffset[2] = sumAz / n - 4096; // remove 1g
        gyroOffset[0]  = sumGx / n;
        gyroOffset[1]  = sumGy / n;
        gyroOffset[2]  = sumGz / n;
    }

    Serial.printf("[CAL] Offsets: ax=%d ay=%d az=%d | gx=%d gy=%d gz=%d\n",
                  accelOffset[0], accelOffset[1], accelOffset[2],
                  gyroOffset[0],  gyroOffset[1],  gyroOffset[2]);

    // Run filter for 2 seconds to let quaternion converge before zeroing
    Serial.println("[CAL] Converging orientation filter...");
    uint32_t converge = millis();
    while (millis() - converge < 2000) {
        int16_t ax, ay, az, gx, gy, gz;
        if (mpu_read_raw(&ax, &ay, &az, &gx, &gy, &gz)) {
            ax -= accelOffset[0]; ay -= accelOffset[1]; az -= accelOffset[2];
            gx -= gyroOffset[0];  gy -= gyroOffset[1];  gz -= gyroOffset[2];
            float fgx = gx * GYRO_SCALE * DEG_TO_RAD;
            float fgy = gy * GYRO_SCALE * DEG_TO_RAD;
            float fgz = gz * GYRO_SCALE * DEG_TO_RAD;
            float fax = ax * ACCEL_SCALE;
            float fay = ay * ACCEL_SCALE;
            float faz = az * ACCEL_SCALE;
            filter.update(fgx, fgy, fgz, fax, fay, faz, DT);
        }
        delay(10);
    }

    // Capture standing reference angles
    zeroPitch = filter.getPitch();
    zeroRoll  = filter.getRoll();
    Serial.printf("[CAL] Zero reference: pitch=%.2f° roll=%.2f°\n", zeroPitch, zeroRoll);
}

// ─── Circular buffer utilities ────────────────────────────────────────────────

static void push_accel_z(float az) {
    accelZBuf[accelZHead % BOUNCE_BUF_SIZE] = az;
    accelZHead++;
}

static float compute_bounce() {
    float vmin = accelZBuf[0], vmax = accelZBuf[0];
    for (uint8_t i = 1; i < BOUNCE_BUF_SIZE; i++) {
        if (accelZBuf[i] < vmin) vmin = accelZBuf[i];
        if (accelZBuf[i] > vmax) vmax = accelZBuf[i];
    }
    return vmax - vmin;
}

static void push_pitch(float pitch) {
    pitchBuf[pitchHead % LEAN_BUF_SIZE] = pitch;
    pitchHead++;
    if (pitchHead >= LEAN_BUF_SIZE) pitchBufFull = true;
}

static float compute_lean_variability() {
    uint8_t count = pitchBufFull ? LEAN_BUF_SIZE : (pitchHead % LEAN_BUF_SIZE);
    if (count < 2) return 0.0f;
    float sum = 0.0f;
    for (uint8_t i = 0; i < count; i++) sum += pitchBuf[i];
    float mean = sum / count;
    float var = 0.0f;
    for (uint8_t i = 0; i < count; i++) {
        float d = pitchBuf[i] - mean;
        var += d * d;
    }
    return sqrtf(var / count);
}

// ─── BLE packet sender ────────────────────────────────────────────────────────

/**
 * Pack and send a 24-byte little-endian BLE notification at 20 Hz.
 *
 * Packet layout (see file header):
 *   [0-3]   forward_lean_deg    float LE
 *   [4-7]   lateral_tilt_deg    float LE
 *   [8-11]  vertical_bounce_g   float LE
 *   [12-15] trunk_sway_rate_dps float LE
 *   [16-19] lean_variability    float LE
 *   [20-23] timestamp_ms        uint32 LE
 */
static void send_ble_packet() {
    if (!deviceConnected || pCharacteristic == nullptr) return;

    uint8_t packet[24];
    uint32_t ts = millis();

    memcpy(&packet[0],  &forward_lean_deg,    4);
    memcpy(&packet[4],  &lateral_tilt_deg,    4);
    memcpy(&packet[8],  &vertical_bounce_g,   4);
    memcpy(&packet[12], &trunk_sway_rate_dps, 4);
    memcpy(&packet[16], &lean_variability,    4);
    memcpy(&packet[20], &ts,                  4);

    pCharacteristic->setValue(packet, sizeof(packet));
    pCharacteristic->notify();
}

// ─── Arduino setup ───────────────────────────────────────────────────────────

void setup() {
    Serial.begin(115200);
    while (!Serial) delay(10);

    Serial.println("\n===== INSOLE_VEST Firmware v1.0 =====");

    // LED
    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);

    // I2C
    Wire.begin(SDA_PIN, SCL_PIN);
    Wire.setClock(400000);

    // MPU-6050
    if (!mpu_init()) {
        Serial.println("[ERR] MPU init failed — halting");
        while (true) { delay(1000); }
    }
    mpu_calibrate_and_zero();

    // NimBLE setup
    NimBLEDevice::init(DEVICE_NAME);
    NimBLEDevice::setPower(ESP_PWR_LVL_P9);

    pServer = NimBLEDevice::createServer();
    pServer->setCallbacks(new ServerCallbacks());

    NimBLEService* pService = pServer->createService(VEST_SERVICE_UUID);
    pCharacteristic = pService->createCharacteristic(
        VEST_CHAR_UUID,
        NIMBLE_PROPERTY::NOTIFY
    );
    pService->start();

    NimBLEAdvertising* pAdvertising = NimBLEDevice::getAdvertising();
    pAdvertising->addServiceUUID(VEST_SERVICE_UUID);
    pAdvertising->setScanResponse(true);
    pAdvertising->setMinPreferred(0x06);
    NimBLEDevice::startAdvertising();

    Serial.printf("[BLE] Advertising as '%s'\n", DEVICE_NAME);
    Serial.println("[BLE] Service UUID:  " VEST_SERVICE_UUID);
    Serial.println("[BLE] Char UUID:     " VEST_CHAR_UUID);

    lastLoopUs   = micros();
    lastNotifyMs = millis();
}

// ─── Arduino loop ────────────────────────────────────────────────────────────

void loop() {
    // Enforce 100 Hz filter update
    uint32_t now = micros();
    if (now - lastLoopUs < (uint32_t)(1000000 / SAMPLE_RATE_HZ)) return;
    lastLoopUs = now;

    // ── Read IMU ──────────────────────────────────────────────
    int16_t rawAx, rawAy, rawAz, rawGx, rawGy, rawGz;
    if (!mpu_read_raw(&rawAx, &rawAy, &rawAz, &rawGx, &rawGy, &rawGz)) {
        Serial.println("[MPU] Read failed — attempting reinit");
        if (!mpu_init()) delay(500);
        return;
    }

    // Apply calibration
    rawAx -= accelOffset[0]; rawAy -= accelOffset[1]; rawAz -= accelOffset[2];
    rawGx -= gyroOffset[0];  rawGy -= gyroOffset[1];  rawGz -= gyroOffset[2];

    // Convert units
    float ax = rawAx * ACCEL_SCALE;  // g
    float ay = rawAy * ACCEL_SCALE;
    float az = rawAz * ACCEL_SCALE;
    float gx = rawGx * GYRO_SCALE * DEG_TO_RAD;  // rad/s
    float gy = rawGy * GYRO_SCALE * DEG_TO_RAD;
    float gz = rawGz * GYRO_SCALE * DEG_TO_RAD;

    // ── Madgwick filter ────────────────────────────────────────
    filter.update(gx, gy, gz, ax, ay, az, DT);

    float pitch = filter.getPitch();
    float roll  = filter.getRoll();

    // ── Compute features ───────────────────────────────────────

    // Forward lean: pitch relative to standing zero-reference
    // Positive = leaning forward
    forward_lean_deg = pitch - zeroPitch;

    // Lateral tilt: absolute deviation from zero-reference
    // Always positive (magnitude of tilt, no L/R distinction)
    lateral_tilt_deg = fabsf(roll - zeroRoll);

    // Vertical bounce: peak-to-peak of accel-Z over last 10 samples
    push_accel_z(az);
    vertical_bounce_g = compute_bounce();

    // Trunk sway rate: magnitude of gyro Y (°/s = deg/s lateral angular velocity)
    trunk_sway_rate_dps = fabsf(rawGy * GYRO_SCALE);  // still deg/s here

    // Lean variability: std of pitch over last 20 samples
    push_pitch(pitch);
    lean_variability = compute_lean_variability();

    // ── BLE notify at 20 Hz ────────────────────────────────────
    uint32_t nowMs = millis();
    if (nowMs - lastNotifyMs >= VEST_NOTIFY_INTERVAL_MS) {
        lastNotifyMs = nowMs;
        send_ble_packet();

        // Serial debug output at 20 Hz
        Serial.printf(
            "VEST|lean:%.1f|tilt:%.2f|bounce:%.2f|sway:%.1f|var:%.3f\n",
            forward_lean_deg, lateral_tilt_deg,
            vertical_bounce_g, trunk_sway_rate_dps, lean_variability
        );
    }
}
