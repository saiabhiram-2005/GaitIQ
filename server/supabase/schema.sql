-- ============================================================
-- GaitIQ — Supabase Schema
-- Run this in the Supabase SQL Editor after creating your project
-- ============================================================

-- Enable the pg_trgm extension for fast text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ── PROFILES ──────────────────────────────────────────────────────────────────
-- Extends auth.users with app-specific fields.
-- A profile row is auto-created on sign-up via a trigger.
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT,
  full_name   TEXT,
  role        TEXT NOT NULL DEFAULT 'athlete'  CHECK (role IN ('athlete', 'coach')),
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger: auto-create a profile row whenever a new auth.user is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'athlete')
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ── SESSIONS ──────────────────────────────────────────────────────────────────
-- One row per assessment session.
CREATE TABLE IF NOT EXISTS public.sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name            TEXT,                -- auto-generated or user-defined
  started_at      TIMESTAMPTZ NOT NULL,
  ended_at        TIMESTAMPTZ,
  duration_sec    INTEGER,             -- computed: EXTRACT(EPOCH FROM ended_at - started_at)
  stride_count    INTEGER DEFAULT 0,

  -- Aggregate metrics (computed at session end)
  avg_fatigue          REAL,
  peak_fatigue         REAL,
  avg_gsi              REAL,
  avg_cadence          REAL,
  avg_forward_lean     REAL,
  avg_lateral_tilt     REAL,
  avg_vertical_bounce  REAL,
  avg_trunk_sway       REAL,
  avg_knee_flexion     REAL,
  avg_knee_valgus      REAL,
  avg_impact_shock     REAL,

  -- Composite injury risk score (0–100)
  injury_risk_score REAL,

  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── STRIDES ───────────────────────────────────────────────────────────────────
-- One row per detected stride event. Each session_id → many strides.
CREATE TABLE IF NOT EXISTS public.strides (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stride_index    INTEGER NOT NULL,
  timestamp_ms    BIGINT NOT NULL,

  -- Knee features
  knee_flexion_deg    REAL,
  knee_valgus_deg     REAL,
  knee_impact_shock_g REAL,
  cadence_spm         REAL,
  stride_variability  REAL,

  -- Vest features
  forward_lean_deg    REAL,
  lateral_tilt_deg    REAL,
  vertical_bounce_g   REAL,
  trunk_sway_rate_dps REAL,
  lean_variability    REAL,

  -- ML outputs
  fatigue_score   REAL,
  gsi_score       REAL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── ALERTS ────────────────────────────────────────────────────────────────────
-- Alert events fired during a session when a threshold is crossed.
CREATE TABLE IF NOT EXISTS public.session_alerts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,       -- 'fatigue_amber' | 'fatigue_red' | 'valgus_warning' etc.
  severity    TEXT NOT NULL DEFAULT 'warning',  -- 'info' | 'warning' | 'critical'
  message     TEXT NOT NULL,
  metric_value REAL,
  threshold    REAL,
  fired_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── COACH–ATHLETE LINKS ────────────────────────────────────────────────────────
-- Allows coaches to see athlete sessions.
CREATE TABLE IF NOT EXISTS public.coach_athletes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  athlete_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status      TEXT NOT NULL DEFAULT 'pending'  CHECK (status IN ('pending', 'active', 'removed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coach_id, athlete_id)
);

-- ── INDEXES ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_sessions_user_id   ON public.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON public.sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_strides_session_id ON public.strides(session_id);
CREATE INDEX IF NOT EXISTS idx_strides_timestamp  ON public.strides(timestamp_ms);
CREATE INDEX IF NOT EXISTS idx_alerts_session_id  ON public.session_alerts(session_id);

-- ── ROW LEVEL SECURITY ─────────────────────────────────────────────────────────
ALTER TABLE public.profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strides       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_athletes ENABLE ROW LEVEL SECURITY;

-- Profiles: users can only read/write their own
CREATE POLICY "profiles: owner access" ON public.profiles
  USING (auth.uid() = id);

-- Sessions: own + coach access
CREATE POLICY "sessions: owner access" ON public.sessions
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.coach_athletes
      WHERE coach_id = auth.uid() AND athlete_id = user_id AND status = 'active'
    )
  );

-- Strides: same as sessions
CREATE POLICY "strides: owner access" ON public.strides
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.coach_athletes
      WHERE coach_id = auth.uid() AND athlete_id = user_id AND status = 'active'
    )
  );

-- Alerts
CREATE POLICY "alerts: owner access" ON public.session_alerts
  USING (auth.uid() = user_id);

-- Coach–athlete: both sides can see the link
CREATE POLICY "coach_athletes: participant access" ON public.coach_athletes
  USING (auth.uid() = coach_id OR auth.uid() = athlete_id);
