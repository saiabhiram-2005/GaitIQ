/**
 * AuthService.ts — Supabase Auth wrapper
 * ========================================
 * All authentication operations are centralised here.
 * The rest of the app never imports supabase directly for auth.
 *
 * Methods:
 *   signUp(email, password, fullName, role) → { user, error }
 *   signIn(email, password)                 → { user, error }
 *   signOut()                               → void
 *   getSession()                            → Session | null
 *   getUser()                               → User | null
 *   onAuthStateChange(cb)                   → unsubscribe fn
 */

import { supabase } from './supabase';
import type { User, Session } from './supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

export type UserRole = 'athlete' | 'coach';

export interface AuthResult {
  user:  User | null;
  error: string | null;
}

// ─── Auth methods ─────────────────────────────────────────────────────────────

export const AuthService = {
  /**
   * Create a new account.
   * The `handle_new_user` Supabase trigger auto-creates a profile row.
   */
  async signUp(
    email: string,
    password: string,
    fullName: string,
    role: UserRole = 'athlete',
  ): Promise<AuthResult> {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName, role },
      },
    });

    if (error) return { user: null, error: error.message };
    return { user: data.user, error: null };
  },

  /**
   * Sign in with email + password.
   */
  async signIn(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) return { user: null, error: error.message };
    return { user: data.user, error: null };
  },

  /**
   * Sign out and clear the persisted session from AsyncStorage.
   */
  async signOut(): Promise<void> {
    await supabase.auth.signOut();
  },

  /**
   * Get the currently active Session object (includes JWT, expires_at, etc).
   * Returns null if not authenticated.
   */
  async getSession(): Promise<Session | null> {
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  /**
   * Get the current User object.
   * Returns null if not authenticated.
   */
  async getUser(): Promise<User | null> {
    const { data } = await supabase.auth.getUser();
    return data.user;
  },

  /**
   * Subscribe to auth state changes.
   * Returns an unsubscribe function — call it in useEffect cleanup.
   *
   * Usage:
   *   const unsub = AuthService.onAuthStateChange((user) => setUser(user));
   *   return () => unsub();
   */
  onAuthStateChange(callback: (user: User | null) => void): () => void {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  },
};
