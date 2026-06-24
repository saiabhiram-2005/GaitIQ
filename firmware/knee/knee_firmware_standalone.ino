/**
 * knee_firmware_standalone.ino — STANDALONE ESP32-C3 Knee Module
 * ================================================================
 * This is a self-contained version for flashing WITHOUT needing
 * the shared/ folder. Send this single file to your friend.
 *
 * Hardware:      ESP32-C3 Dev Module
 * IMU:           MPU-6050 via I2C  (SDA=GPIO8, SCL=GPIO9)
 * Library:       NimBLE-Arduino >= 1.4.0  (install via Library Manager)
 * Upload speed:  115200
 *
 * After flashing, open Serial Monitor at 115200 baud.
 * You should see:
 *   ===== INSOLE_KNEE Firmware v1.0 =====
 *   [MPU] Initialised OK
 *   [CAL] Hold still for 1 second - calibrating...
 *   [BLE] Advertising as 'INSOLE_KNEE'
 *
 * BLE Packet (28 bytes, little-endian) sent on each detected stride:
 *   [0-3]   knee_flexion_deg     float32 LE
 *   [4-7]   knee_valgus_deg      float32 LE
 *   [8-11]  knee_impact_shock_g  float32 LE
 *   [12-15] cadence_spm          float32 LE
 *   [16-19] stride_variability   float32 LE
 *   [20-23] stride_index         uint32  LE
 *   [24-27] timestamp_ms         uint32  LE
 */

#include <Wire.h>
#include <NimBLEDevice.h>
#include <NimBLEServer.h>
#include <NimBLEUtils.h>

// ─── BLE Configuration ──────────────────────────────────────────────────────
#define DEVICE_NAME       "INSOLE_KNEE"
#define KNEE_SERVICE_UUID "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define KNEE_CHAR_UUID    "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"

// ─── I2C & IMU ──────────────────────────────────────────────────────────────
#define SDA_PIN   8
#define SCL_PIN   9
#define MPU_ADDR  0x68

// MPU-6050 register map
#define MPU_REG_PWR_MGMT_1   0x6B
#define MPU_REG_GYRO_CONFIG  0x1B
#define MPU_REG_ACCEL_CONFIG 0x1C
#define MPU_REG_CONFIG       0x1A
#define MPU_REG_ACCEL_XOUT   0x3B

// Sensor scaling:  Gyro ±2000°/s = 16.4 LSB/(°/s),  Accel ±8g = 4096 LSB/g
#define GYRO_SCALE   (1.0f / 16.4f)
#define ACCEL_SCALE  (1.0f / 4096.0f)
#define DEG_TO_RAD   (3.14159265f / 180.0f)

// ─── Firmware tunables ──────────────────────────────────────────────────────
#define SAMPLE_RATE_HZ          100
#define MADGWICK_BETA           0.1f
#define HEEL_STRIKE_THRESHOLD_G 2.5f
#define HEEL_STRIKE_MIN_SAMPLES 3
#define STRIDE_HISTORY_SIZE     10
#define LED_PIN                 8   // built-in LED on most ESP32-C3 boards

// ─── Madgwick AHRS (inlined — no external header needed) ────────────────────
class MadgwickFilter {
public:
  float q0 = 1, q1 = 0, q2 = 0, q3 = 0;
  float beta;
  MadgwickFilter(float b) : beta(b) {}

  void update(float gx, float gy, float gz,
              float ax, float ay, float az, float dt) {
    float recipNorm;
    float s0, s1, s2, s3;
    float qDot1, qDot2, qDot3, qDot4;
    float _2q0, _2q1, _2q2, _2q3, _4q0, _4q1, _4q2, _8q1, _8q2;
    float q0q0, q1q1, q2q2, q3q3;

    qDot1 = 0.5f * (-q1 * gx - q2 * gy - q3 * gz);
    qDot2 = 0.5f * ( q0 * gx + q2 * gz - q3 * gy);
    qDot3 = 0.5f * ( q0 * gy - q1 * gz + q3 * gx);
    qDot4 = 0.5f * ( q0 * gz + q1 * gy - q2 * gx);

    float norm = sqrtf(ax * ax + ay * ay + az * az);
    if (norm == 0.0f) { q0 += qDot1 * dt; q1 += qDot2 * dt; q2 += qDot3 * dt; q3 += qDot4 * dt; return; }
    recipNorm = 1.0f / norm;
    ax *= recipNorm; ay *= recipNorm; az *= recipNorm;

    _2q0 = 2.0f * q0; _2q1 = 2.0f * q1; _2q2 = 2.0f * q2; _2q3 = 2.0f * q3;
    _4q0 = 4.0f * q0; _4q1 = 4.0f * q1; _4q2 = 4.0f * q2;
    _8q1 = 8.0f * q1; _8q2 = 8.0f * q2;
    q0q0 = q0 * q0; q1q1 = q1 * q1; q2q2 = q2 * q2; q3q3 = q3 * q3;

    s0 = _4q0 * q2q2 + _2q2 * ax + _4q0 * q1q1 - _2q1 * ay;
    s1 = _4q1 * q3q3 - _2q3 * ax + 4.0f * q0q0 * q1 - _2q0 * ay - _4q1 + _8q1 * q1q1 + _8q1 * q2q2 + _4q1 * az;
    s2 = 4.0f * q0q0 * q2 + _2q0 * ax + _4q2 * q3q3 - _2q3 * ay - _4q2 + _8q2 * q1q1 + _8q2 * q2q2 + _4q2 * az;
    s3 = 4.0f * q1q1 * q3 - _2q1 * ax + 4.0f * q2q2 * q3 - _2q2 * ay;

    recipNorm = 1.0f / sqrtf(s0 * s0 + s1 * s1 + s2 * s2 + s3 * s3);
    s0 *= recipNorm; s1 *= recipNorm; s2 *= recipNorm; s3 *= recipNorm;

    qDot1 -= beta * s0; qDot2 -= beta * s1; qDot3 -= beta * s2; qDot4 -= beta * s3;

    q0 += qDot1 * dt; q1 += qDot2 * dt; q2 += qDot3 * dt; q3 += qDot4 * dt;
    recipNorm = 1.0f / sqrtf(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3);
    q0 *= recipNorm; q1 *= recipNorm; q2 *= recipNorm; q3 *= recipNorm;
  }

  float getPitch() { return asinf(-2.0f * (q1 * q3 - q0 * q2)) * (180.0f / 3.14159265f); }
  float getRoll()  { return atan2f(2.0f * (q0 * q1 + q2 * q3), 1.0f - 2.0f * (q1 * q1 + q2 * q2)) * (180.0f / 3.14159265f); }
};

// ─── Globals ─────────────────────────────────────────────────────────────────
MadgwickFilter    filter(MADGWICK_BETA);
NimBLEServer*     pServer         = nullptr;
NimBLECharacteristic* pCharacteristic = nullptr;
bool              deviceConnected  = false;

int16_t accelOffset[3] = {0, 0, 0};
int16_t gyroOffset[3]  = {0, 0, 0};

uint8_t  aboveThresholdCount = 0;
bool     inHeelStrike        = false;
uint32_t lastStrikeMs        = 0;
uint32_t strideIndex         = 0;

float  strideIntervals[STRIDE_HISTORY_SIZE] = {0};
uint8_t intervalHead  = 0;
uint8_t intervalCount = 0;

float knee_flexion_deg    = 0.0f;
float knee_valgus_deg     = 0.0f;
float knee_impact_shock_g = 0.0f;
float cadence_spm         = 0.0f;
float stride_variability  = 0.0f;

uint32_t lastLoopUs = 0;
const float DT = 1.0f / SAMPLE_RATE_HZ;

// ─── BLE Server Callbacks ────────────────────────────────────────────────────
class ServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer* pServer) override {
    deviceConnected = true;
    digitalWrite(LED_PIN, HIGH);
    Serial.println("[BLE] Client connected!");
  }
  void onDisconnect(NimBLEServer* pServer) override {
    deviceConnected = false;
    digitalWrite(LED_PIN, LOW);
    Serial.println("[BLE] Client disconnected — restarting advertising");
    NimBLEDevice::startAdvertising();
  }
};

// ─── MPU-6050 helpers ────────────────────────────────────────────────────────
static bool mpu_write_reg(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg); Wire.write(value);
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
    ok &= mpu_write_reg(MPU_REG_PWR_MGMT_1,  0x00); delay(100);
    ok &= mpu_write_reg(MPU_REG_GYRO_CONFIG,  0x18); // ±2000°/s
    ok &= mpu_write_reg(MPU_REG_ACCEL_CONFIG, 0x10); // ±8g
    ok &= mpu_write_reg(MPU_REG_CONFIG,       0x03); // DLPF 42Hz
    if (ok) { Serial.println("[MPU] Initialised OK"); return true; }
    Serial.printf("[MPU] Init attempt %d failed — retrying\n", attempt + 1);
    delay(200);
  }
  Serial.println("[MPU] Init FAILED after 3 attempts");
  return false;
}

static void mpu_calibrate() {
  Serial.println("[CAL] Hold still for 1 second - calibrating...");
  int32_t sumAx = 0, sumAy = 0, sumAz = 0;
  int32_t sumGx = 0, sumGy = 0, sumGz = 0;
  int n = 0;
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
    accelOffset[2] = sumAz / n - 4096; // remove 1g on Z
    gyroOffset[0]  = sumGx / n;
    gyroOffset[1]  = sumGy / n;
    gyroOffset[2]  = sumGz / n;
  }
  Serial.printf("[CAL] Done. ax=%d ay=%d az=%d | gx=%d gy=%d gz=%d\n",
    accelOffset[0], accelOffset[1], accelOffset[2],
    gyroOffset[0], gyroOffset[1], gyroOffset[2]);
}

// ─── Stride variability ──────────────────────────────────────────────────────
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

// ─── BLE packet sender ───────────────────────────────────────────────────────
static void send_ble_packet() {
  if (!deviceConnected || pCharacteristic == nullptr) return;
  uint8_t packet[28];
  uint32_t ts = millis();
  memcpy(&packet[0],  &knee_flexion_deg,     4);
  memcpy(&packet[4],  &knee_valgus_deg,       4);
  memcpy(&packet[8],  &knee_impact_shock_g,   4);
  memcpy(&packet[12], &cadence_spm,           4);
  memcpy(&packet[16], &stride_variability,    4);
  memcpy(&packet[20], &strideIndex,           4);
  memcpy(&packet[24], &ts,                    4);
  pCharacteristic->setValue(packet, sizeof(packet));
  pCharacteristic->notify();
}

// ─── Setup ───────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  while (!Serial) delay(10);
  Serial.println("\n===== INSOLE_KNEE Firmware v1.0 =====");

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setClock(400000);

  if (!mpu_init()) {
    Serial.println("[ERR] MPU init failed — halting");
    while (true) delay(1000);
  }
  mpu_calibrate();

  // NimBLE — name MUST be set before createServer()
  NimBLEDevice::init(DEVICE_NAME);
  NimBLEDevice::setPower(ESP_PWR_LVL_P9);

  pServer = NimBLEDevice::createServer();
  pServer->setCallbacks(new ServerCallbacks());

  NimBLEService* pService = pServer->createService(KNEE_SERVICE_UUID);
  pCharacteristic = pService->createCharacteristic(
    KNEE_CHAR_UUID,
    NIMBLE_PROPERTY::NOTIFY
  );
  pService->start();

  NimBLEAdvertising* pAdv = NimBLEDevice::getAdvertising();
  pAdv->addServiceUUID(KNEE_SERVICE_UUID);
  pAdv->setScanResponse(true);
  pAdv->setMinPreferred(0x06);  // required for iPhone
  pAdv->setMaxPreferred(0x12);
  NimBLEDevice::startAdvertising();

  Serial.printf("[BLE] Advertising as '%s'\n", DEVICE_NAME);
  Serial.println("[BLE] Service: " KNEE_SERVICE_UUID);
  Serial.println("[BLE] Char:    " KNEE_CHAR_UUID);
  Serial.println("[BLE] Waiting for connection from phone...");

  lastLoopUs = micros();
}

// ─── Loop ────────────────────────────────────────────────────────────────────
void loop() {
  // Enforce 100 Hz timing
  uint32_t now = micros();
  if (now - lastLoopUs < (uint32_t)(1000000 / SAMPLE_RATE_HZ)) return;
  lastLoopUs = now;

  int16_t rawAx, rawAy, rawAz, rawGx, rawGy, rawGz;
  if (!mpu_read_raw(&rawAx, &rawAy, &rawAz, &rawGx, &rawGy, &rawGz)) {
    Serial.println("[MPU] Read failed — attempting reinit");
    if (!mpu_init()) delay(500);
    return;
  }

  rawAx -= accelOffset[0]; rawAy -= accelOffset[1]; rawAz -= accelOffset[2];
  rawGx -= gyroOffset[0];  rawGy -= gyroOffset[1];  rawGz -= gyroOffset[2];

  float ax = rawAx * ACCEL_SCALE;
  float ay = rawAy * ACCEL_SCALE;
  float az = rawAz * ACCEL_SCALE;
  float gx = rawGx * GYRO_SCALE * DEG_TO_RAD;
  float gy = rawGy * GYRO_SCALE * DEG_TO_RAD;
  float gz = rawGz * GYRO_SCALE * DEG_TO_RAD;

  filter.update(gx, gy, gz, ax, ay, az, DT);

  float accelMag = sqrtf(ax * ax + ay * ay + az * az);

  if (az > HEEL_STRIKE_THRESHOLD_G) {
    aboveThresholdCount++;
  } else {
    aboveThresholdCount = 0;
    inHeelStrike = false;
  }

  if (aboveThresholdCount >= HEEL_STRIKE_MIN_SAMPLES && !inHeelStrike) {
    inHeelStrike = true;
    uint32_t nowMs = millis();
    strideIndex++;

    knee_flexion_deg    = filter.getPitch();
    knee_valgus_deg     = filter.getRoll();
    knee_impact_shock_g = accelMag;

    if (lastStrikeMs > 0) {
      float interval_s = (nowMs - lastStrikeMs) / 1000.0f;
      if (interval_s > 0.3f && interval_s < 2.0f) {
        push_interval(interval_s);
        cadence_spm       = 60.0f / interval_s;
        stride_variability = compute_variability();
        send_ble_packet();
        Serial.printf("STRIDE|flex:%.1f|valg:%.1f|shock:%.2f|cad:%.1f|var:%.3f\n",
          knee_flexion_deg, knee_valgus_deg,
          knee_impact_shock_g, cadence_spm, stride_variability);
      }
    }
    lastStrikeMs = nowMs;
  }
}
