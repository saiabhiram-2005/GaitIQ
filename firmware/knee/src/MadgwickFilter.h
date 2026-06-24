/**
 * MadgwickFilter.h — Madgwick AHRS quaternion filter
 *
 * Implements Sebastian Madgwick's gradient-descent orientation filter
 * using only accelerometer + gyroscope (6-DOF, no magnetometer).
 *
 * Reference:
 *   S. O. H. Madgwick, "An efficient orientation filter for inertial and
 *   inertial/magnetic sensor arrays", April 2010.
 *
 * Usage:
 *   MadgwickFilter filter(MADGWICK_BETA);
 *   filter.update(gx, gy, gz, ax, ay, az, dt);  // call at SAMPLE_RATE_HZ
 *   float pitch = filter.getPitch();
 *   float roll  = filter.getRoll();
 */

#pragma once
#include <math.h>

class MadgwickFilter {
public:
    // ── Public state ────────────────────────────────────────────
    float beta;             // algorithm gain (convergence rate)
    float q0, q1, q2, q3;  // unit quaternion components [w, x, y, z]

    /**
     * Constructor.
     * @param beta  Madgwick gain (default = MADGWICK_BETA = 0.1)
     *              Higher values respond faster but are noisier.
     */
    explicit MadgwickFilter(float beta = 0.1f);

    /**
     * Update the quaternion estimate with new 6-DOF IMU data.
     *
     * Call this once per sample at a fixed rate (dt = 1/SAMPLE_RATE_HZ).
     *
     * @param gx, gy, gz  Gyroscope readings in rad/s
     *                    Convert from raw: raw / 16.4 * (PI/180) for ±2000°/s
     * @param ax, ay, az  Accelerometer readings in g
     *                    Convert from raw: raw / 4096.0 for ±8g
     * @param dt          Time delta in seconds (1.0f / SAMPLE_RATE_HZ)
     */
    void update(float gx, float gy, float gz,
                float ax, float ay, float az,
                float dt);

    /**
     * Pitch — rotation around the sensor's X-axis.
     * Body-mounted interpretation:
     *   Knee module : knee flexion angle (positive = more flexed)
     *   Chest vest  : forward lean angle (positive = leaning forward)
     *
     * @return Pitch angle in degrees, range approximately [-180, +180]
     */
    float getPitch() const;

    /**
     * Roll — rotation around the sensor's Y-axis.
     * Body-mounted interpretation:
     *   Knee module : knee valgus/varus (positive = valgus / inward collapse)
     *   Chest vest  : lateral trunk tilt (positive = tilt right)
     *
     * @return Roll angle in degrees, range approximately [-90, +90]
     */
    float getRoll() const;

    /**
     * Yaw — rotation around the sensor's Z-axis.
     * Represents heading / foot rotation.
     * Note: yaw drifts without a magnetometer; use only for relative changes.
     *
     * @return Yaw angle in degrees, range approximately [-180, +180]
     */
    float getYaw() const;

    /**
     * Reset quaternion to identity (upright, no rotation).
     * Call this to reinitialise after a large disturbance.
     */
    void reset();
};
