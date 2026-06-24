/**
 * SessionService.ts — Session persistence to Supabase
 * =====================================================
 * Handles saving sessions and stride batches to the database.
 * Called from SessionScreen when the user ends a session.
 *
 * Data flow:
 *   1. User presses END → SessionScreen calls SessionService.saveSession(...)
 *   2. saveSession() creates a sessions row and batches-inserts strides
 *   3. Returns the saved session ID for navigation to the summary screen
 *
 * History queries:
 *   fetchSessionHistory(userId) → last 20 sessions with aggregate metrics
 *   fetchSessionDetail(sessionId) → full session with all stride rows
 */

import { supabase } from './supabase';
import type { StrideData } from '../data/mockData';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SessionSummary {
  id:               string;
  name:             string;
  started_at:       string;
  ended_at:         string;
  duration_sec:     number;
  stride_count:     number;
  avg_fatigue:      number;
  peak_fatigue:     number;
  avg_gsi:          number;
  avg_cadence:      number;
  avg_forward_lean: number;
  injury_risk_score: number;
}

export interface LiveSessionSnapshot {
  userId:          string;
  startedAt:       Date;
  strideHistory:   StrideData[];
  fatigueScore:    number;
  gsiScore:        number;
  cadence:         number;
  forwardLean:     number;
  lateralTilt:     number;
  verticalBounce:  number;
  trunkSwayRate:   number;
  kneeFlexion:     number;
  kneeValgus:      number;
  kneeImpactShock: number;
  strideVariability: number;
  leanVariability: number;
}

// ─── Auto-name generator ──────────────────────────────────────────────────────

const SESSION_PREFIXES = [
  'Morning Run', 'Interval Training', 'Tempo Session', 'Easy Recovery',
  'Long Run', 'Track Work', 'Hill Session', 'Biomechanics Test',
  'Evening Run', 'Threshold Run', 'Fatigue Study', 'Gait Assessment',
];

function generateSessionName(): string {
  const prefix = SESSION_PREFIXES[Math.floor(Math.random() * SESSION_PREFIXES.length)];
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${prefix} · ${timeStr}`;
}

// ─── Compute aggregate metrics from stride history ────────────────────────────

function computeAggregates(snapshot: LiveSessionSnapshot) {
  const strides = snapshot.strideHistory;
  const n = strides.length || 1;

  const avg = (key: keyof StrideData) =>
    strides.reduce((sum, s) => sum + (Number(s[key]) || 0), 0) / n;

  const durationSec = Math.round(
    (new Date().getTime() - snapshot.startedAt.getTime()) / 1000
  );

  const fatigueValues = strides.map(s => s.fatigueScore || 0);
  const peakFatigue = fatigueValues.length > 0 ? Math.max(...fatigueValues) : snapshot.fatigueScore;

  // Composite injury risk: weighted fusion of fatigue + valgus + GSI deviation
  const injuryRisk = Math.min(100, Math.round(
    snapshot.fatigueScore * 40 +
    Math.min(snapshot.kneeValgus / 10, 1) * 30 +
    (1 - snapshot.gsiScore) * 30
  ) * 100);

  return {
    duration_sec:       durationSec,
    stride_count:       strides.length,
    avg_fatigue:        snapshot.fatigueScore,
    peak_fatigue:       peakFatigue,
    avg_gsi:            snapshot.gsiScore,
    avg_cadence:        snapshot.cadence,
    avg_forward_lean:   snapshot.forwardLean,
    avg_lateral_tilt:   snapshot.lateralTilt,
    avg_vertical_bounce: snapshot.verticalBounce,
    avg_trunk_sway:     snapshot.trunkSwayRate,
    avg_knee_flexion:   snapshot.kneeFlexion,
    avg_knee_valgus:    snapshot.kneeValgus,
    avg_impact_shock:   snapshot.kneeImpactShock,
    injury_risk_score:  injuryRisk,
  };
}

// ─── SessionService ───────────────────────────────────────────────────────────

export const SessionService = {
  /**
   * Save a completed session to Supabase.
   * Inserts the session row, then batch-inserts stride rows in groups of 100.
   * Returns the saved session ID (for navigation to replay/summary).
   */
  async saveSession(snapshot: LiveSessionSnapshot): Promise<{ id: string | null; error: string | null }> {
    const endedAt = new Date();
    const aggregates = computeAggregates(snapshot);

    // 1. Insert the session row
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .insert({
        user_id:    snapshot.userId,
        name:       generateSessionName(),
        started_at: snapshot.startedAt.toISOString(),
        ended_at:   endedAt.toISOString(),
        ...aggregates,
      })
      .select('id')
      .single();

    if (sessionError || !session) {
      return { id: null, error: sessionError?.message ?? 'Failed to save session' };
    }

    const sessionId = session.id as string;

    // 2. Batch-insert stride rows (100 at a time to stay under Supabase limits)
    if (snapshot.strideHistory.length > 0) {
      const strideRows = snapshot.strideHistory.map((s, i) => ({
        session_id:          sessionId,
        user_id:             snapshot.userId,
        stride_index:        i,
        timestamp_ms:        s.timestamp ?? Date.now(),
        knee_flexion_deg:    s.kneeFlexion    ?? null,
        knee_valgus_deg:     s.kneeValgus     ?? null,
        knee_impact_shock_g: s.kneeImpactShock ?? null,
        cadence_spm:         s.cadence        ?? null,
        stride_variability:  s.strideVariability ?? null,
        forward_lean_deg:    s.forwardLean    ?? null,
        lateral_tilt_deg:    s.lateralTilt    ?? null,
        vertical_bounce_g:   s.verticalBounce ?? null,
        trunk_sway_rate_dps: s.trunkSwayRate  ?? null,
        lean_variability:    s.leanVariability ?? null,
        fatigue_score:       s.fatigueScore   ?? null,
        gsi_score:           s.gsiScore       ?? null,
      }));

      // Batch in groups of 100
      for (let i = 0; i < strideRows.length; i += 100) {
        const batch = strideRows.slice(i, i + 100);
        const { error: strideError } = await supabase.from('strides').insert(batch);
        if (strideError) {
          console.warn('[SessionService] Stride batch insert error:', strideError.message);
          // Non-fatal — session row is already saved
        }
      }
    }

    return { id: sessionId, error: null };
  },

  /**
   * Fetch the last 20 sessions for a user, ordered newest-first.
   */
  async fetchSessionHistory(userId: string): Promise<SessionSummary[]> {
    const { data, error } = await supabase
      .from('sessions')
      .select(`
        id, name, started_at, ended_at, duration_sec, stride_count,
        avg_fatigue, peak_fatigue, avg_gsi, avg_cadence,
        avg_forward_lean, injury_risk_score
      `)
      .eq('user_id', userId)
      .order('started_at', { ascending: false })
      .limit(20);

    if (error) {
      console.warn('[SessionService] fetchSessionHistory error:', error.message);
      return [];
    }
    return (data ?? []) as SessionSummary[];
  },

  /**
   * Fetch full strides for a specific session (for replay scrubbing).
   * Returns strides ordered by stride_index ascending.
   */
  async fetchSessionStrides(sessionId: string) {
    const { data, error } = await supabase
      .from('strides')
      .select('*')
      .eq('session_id', sessionId)
      .order('stride_index', { ascending: true });

    if (error) {
      console.warn('[SessionService] fetchSessionStrides error:', error.message);
      return [];
    }
    return data ?? [];
  },

  /**
   * Delete a session (and all its strides via CASCADE).
   */
  async deleteSession(sessionId: string): Promise<boolean> {
    const { error } = await supabase.from('sessions').delete().eq('id', sessionId);
    return !error;
  },
};
