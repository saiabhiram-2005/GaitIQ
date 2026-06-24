/**
 * MadgwickFilter.cpp — Madgwick AHRS implementation (6-DOF, no magnetometer)
 *
 * Algorithm based on:
 *   S. O. H. Madgwick, "An efficient orientation filter for inertial and
 *   inertial/magnetic sensor arrays", 2010.
 *   http://www.x-io.co.uk/res/doc/madgwick_internal_report.pdf
 *
 * This implementation uses the gradient-descent optimisation step
 * without the magnetometer correction term, making it suitable for
 * body-worn IMUs (knee, chest) where magnetic interference is common.
 */

#include "MadgwickFilter.h"

// ─── Constructor ─────────────────────────────────────────────────────────────

MadgwickFilter::MadgwickFilter(float beta_) : beta(beta_) {
    reset();
}

// ─── Reset ───────────────────────────────────────────────────────────────────

void MadgwickFilter::reset() {
    q0 = 1.0f;
    q1 = 0.0f;
    q2 = 0.0f;
    q3 = 0.0f;
}

// ─── Update (Madgwick gradient-descent, IMU-only) ────────────────────────────

void MadgwickFilter::update(float gx, float gy, float gz,
                             float ax, float ay, float az,
                             float dt) {
    float recipNorm;
    float s0, s1, s2, s3;
    float qDot1, qDot2, qDot3, qDot4;
    float _2q0, _2q1, _2q2, _2q3;
    float _4q0, _4q1, _4q2;
    float _8q1, _8q2;
    float q0q0, q1q1, q2q2, q3q3;

    // Rate of change of quaternion from gyroscope (rad/s inputs expected)
    qDot1 = 0.5f * (-q1 * gx - q2 * gy - q3 * gz);
    qDot2 = 0.5f * ( q0 * gx + q2 * gz - q3 * gy);
    qDot3 = 0.5f * ( q0 * gy - q1 * gz + q3 * gx);
    qDot4 = 0.5f * ( q0 * gz + q1 * gy - q2 * gx);

    // Only apply gradient-descent correction if accelerometer data is valid
    // (avoids corrupting orientation during free-fall or extreme shock)
    float accelMag = sqrtf(ax * ax + ay * ay + az * az);
    if (accelMag > 0.0f) {
        // Normalise accelerometer measurement
        recipNorm = 1.0f / accelMag;
        ax *= recipNorm;
        ay *= recipNorm;
        az *= recipNorm;

        // Auxiliary variables to avoid repeated arithmetic
        _2q0 = 2.0f * q0;
        _2q1 = 2.0f * q1;
        _2q2 = 2.0f * q2;
        _2q3 = 2.0f * q3;
        _4q0 = 4.0f * q0;
        _4q1 = 4.0f * q1;
        _4q2 = 4.0f * q2;
        _8q1 = 8.0f * q1;
        _8q2 = 8.0f * q2;
        q0q0 = q0 * q0;
        q1q1 = q1 * q1;
        q2q2 = q2 * q2;
        q3q3 = q3 * q3;

        // Gradient-descent algorithm corrective step
        // Objective function: F = R^T * [0,0,1] - a (gravity reference)
        s0 = _4q0 * q2q2 + _2q2 * ax + _4q0 * q1q1 - _2q1 * ay;
        s1 = _4q1 * q3q3 - _2q3 * ax + 4.0f * q0q0 * q1 - _2q0 * ay
             - _4q1 + _8q1 * q1q1 + _8q1 * q2q2 + _4q1 * az;
        s2 = 4.0f * q0q0 * q2 + _2q0 * ax + _4q2 * q3q3 - _2q3 * ay
             - _4q2 + _8q2 * q1q1 + _8q2 * q2q2 + _4q2 * az;
        s3 = 4.0f * q1q1 * q3 - _2q1 * ax + 4.0f * q2q2 * q3 - _2q2 * ay;

        // Normalise gradient step
        recipNorm = 1.0f / sqrtf(s0 * s0 + s1 * s1 + s2 * s2 + s3 * s3);
        s0 *= recipNorm;
        s1 *= recipNorm;
        s2 *= recipNorm;
        s3 *= recipNorm;

        // Apply feedback step: subtract scaled gradient from rate of change
        qDot1 -= beta * s0;
        qDot2 -= beta * s1;
        qDot3 -= beta * s2;
        qDot4 -= beta * s3;
    }

    // Integrate rate of change to yield quaternion (Euler integration)
    q0 += qDot1 * dt;
    q1 += qDot2 * dt;
    q2 += qDot3 * dt;
    q3 += qDot4 * dt;

    // Normalise quaternion to maintain unit length
    recipNorm = 1.0f / sqrtf(q0 * q0 + q1 * q1 + q2 * q2 + q3 * q3);
    q0 *= recipNorm;
    q1 *= recipNorm;
    q2 *= recipNorm;
    q3 *= recipNorm;
}

// ─── Euler angle extraction ───────────────────────────────────────────────────

/**
 * getPitch — rotation around X-axis (forward/backward tilt).
 *
 * Formula: pitch = atan2(2(q0*q1 + q2*q3), 1 - 2(q1^2 + q2^2))
 * Returns degrees. Positive = nose/knee tilted forward.
 */
float MadgwickFilter::getPitch() const {
    float sinp = 2.0f * (q0 * q1 + q2 * q3);
    float cosp = 1.0f - 2.0f * (q1 * q1 + q2 * q2);
    return atan2f(sinp, cosp) * (180.0f / M_PI);
}

/**
 * getRoll — rotation around Y-axis (side-to-side tilt).
 *
 * Formula: roll = asin(2(q0*q2 - q3*q1))
 * Clamped to [-1, 1] before asin to guard against floating-point rounding.
 * Returns degrees. Positive = tilted right.
 */
float MadgwickFilter::getRoll() const {
    float sinr = 2.0f * (q0 * q2 - q3 * q1);
    // Clamp to valid asin domain
    if (sinr >  1.0f) sinr =  1.0f;
    if (sinr < -1.0f) sinr = -1.0f;
    return asinf(sinr) * (180.0f / M_PI);
}

/**
 * getYaw — rotation around Z-axis (heading / axial rotation).
 *
 * Formula: yaw = atan2(2(q0*q3 + q1*q2), 1 - 2(q2^2 + q3^2))
 * Note: drifts over time without magnetometer correction.
 * Returns degrees.
 */
float MadgwickFilter::getYaw() const {
    float siny = 2.0f * (q0 * q3 + q1 * q2);
    float cosy = 1.0f - 2.0f * (q2 * q2 + q3 * q3);
    return atan2f(siny, cosy) * (180.0f / M_PI);
}
