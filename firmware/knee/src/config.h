/**
 * config.h — Shared constants for all ESP32-C3 firmware
 *
 * Include this file in both knee_firmware.ino and vest_firmware.ino.
 * Do NOT modify individual device firmware to change these constants;
 * always update here so both devices stay in sync.
 *
 * Hardware: ESP32-C3 with MPU-6050 via I2C
 */

#pragma once

// ─── I2C Pin Configuration ─────────────────────────────────────────────────
// ESP32-C3 default I2C pins (override in board config if wired differently)
#define SDA_PIN 8
#define SCL_PIN 9

// MPU-6050 I2C address (AD0 pin LOW = 0x68, AD0 pin HIGH = 0x69)
#define MPU_ADDR 0x68

// ─── Madgwick AHRS Filter ─────────────────────────────────────────────────
// Sample rate for the main IMU + filter loop
#define SAMPLE_RATE_HZ 100

// Madgwick beta gain: higher = faster response but more noise
// 0.1 is a good balance for walking/running on body-mounted IMUs
#define MADGWICK_BETA 0.1f

// ─── BLE Transport ────────────────────────────────────────────────────────
// Maximum Transmission Unit for BLE notifications (bytes)
// Knee packet = 28 bytes, Vest packet = 24 bytes — both fit within 64
#define BLE_MTU 64
