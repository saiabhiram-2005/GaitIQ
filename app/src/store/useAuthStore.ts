/**
 * useAuthStore.ts — Zustand global auth state
 * =============================================
 * Single source of truth for the currently signed-in user.
 * AppNavigator reads this to decide whether to show Auth or Main stack.
 *
 * The store bootstraps itself by:
 *   1. Checking for a persisted Supabase session on mount (bootstrapAuth)
 *   2. Subscribing to auth state changes so any token refresh or signOut
 *      is automatically reflected in the UI
 */

import { create } from 'zustand';
import { AuthService } from '../services/AuthService';
import type { User } from '../services/supabase';
import { useSessionStore } from './useSessionStore';

interface AuthState {
  /** Supabase User object, or null if not signed in */
  user:       User | null;
  /** true while we're checking for a persisted session on startup */
  loading:    boolean;
  /** Any auth error message to display */
  authError:  string | null;

  // ── Actions ───────────────────────────────────────────────────────
  setUser:     (user: User | null) => void;
  setLoading:  (loading: boolean) => void;
  setAuthError: (msg: string | null) => void;

  /**
   * Call once at app startup to restore a persisted session.
   * Also sets up an auth state listener so future changes propagate.
   */
  bootstrapAuth: () => () => void;

  /** Sign out the current user */
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user:      null,
  loading:   true,   // start true — we check for session on mount
  authError: null,

  setUser:      (user)    => set({ user }),
  setLoading:   (loading) => set({ loading }),
  setAuthError: (msg)     => set({ authError: msg }),

  bootstrapAuth: () => {
    // Check for an existing persisted session immediately
    AuthService.getUser().then(user => {
      set({ user, loading: false });
    }).catch(() => {
      set({ user: null, loading: false });
    });

    // Subscribe to future auth state changes (token refresh, signOut, etc.)
    const unsubscribe = AuthService.onAuthStateChange((user) => {
      set({ user, loading: false });
    });

    return unsubscribe;
  },

  signOut: async () => {
    await AuthService.signOut();
    useSessionStore.getState().reset();
    set({ user: null, authError: null });
  },
}));
