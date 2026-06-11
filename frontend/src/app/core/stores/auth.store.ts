// ============================================================
// AuthStore — Signal-based auth service (Person D)
// Consumed by: Person B (Student Portal), Person C (Employer Hub)
// ============================================================
import { Injectable, computed, effect, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Session, User } from '@supabase/supabase-js';
import { SupabaseService } from '../services/supabase.service';
import { UserRole } from '../../shared/models/models';

const SESSION_KEY = 'tb_session';
const DEMO_USER_KEY = 'tb_demo_user';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  // ── Private source signals ────────────────────────────────
  private readonly _user    = signal<User | null>(null);
  private readonly _session = signal<Session | null>(null);
  private readonly _loading = signal<boolean>(true);

  // ── Public read-only signals ──────────────────────────────
  readonly currentUser    = this._user.asReadonly();
  readonly currentSession = this._session.asReadonly();
  readonly isLoading      = this._loading.asReadonly();

  readonly isAuthenticated = computed(() => this._user() !== null);

  readonly role = computed<UserRole | null>(() => {
    const u = this._user();
    // Real users carry their role in app_metadata (server-set, tamper-proof);
    // demo/mock users only have user_metadata.
    return (u?.app_metadata?.['role'] as UserRole)
      ?? (u?.user_metadata?.['role'] as UserRole)
      ?? null;
  });

  readonly displayName = computed(() => {
    const u = this._user();
    return u?.user_metadata?.['name'] ?? u?.email ?? 'User';
  });

  constructor(
    private supabase: SupabaseService,
    private router: Router
  ) {
    // Restore session on app init
    this.initSession();

    // Persist session token to localStorage on every change
    effect(() => {
      const session = this._session();
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    });

    // Listen for Supabase auth state changes
    this.supabase.client.auth.onAuthStateChange((event, session) => {
      this._session.set(session);
      // Fall back to a persisted demo user when there's no real session,
      // otherwise the initial null-session event wipes the demo login.
      this._user.set(session?.user ?? this.restoreDemoUser());
      this._loading.set(false);
    });
  }

  // ── Init ─────────────────────────────────────────────────
  private async initSession(): Promise<void> {
    try {
      const { data } = await this.supabase.client.auth.getSession();
      this._session.set(data.session);
      this._user.set(data.session?.user ?? this.restoreDemoUser());
    } catch {
      // Supabase unreachable — try localStorage fallback
      const cached = localStorage.getItem(SESSION_KEY);
      if (cached) {
        try {
          const session = JSON.parse(cached) as Session;
          this._session.set(session);
          this._user.set(session.user);
        } catch { /* ignore parse errors */ }
      }
    } finally {
      this._loading.set(false);
    }
  }

  // ── Auth actions ─────────────────────────────────────────
  async login(email: string, password: string): Promise<{ error: string | null }> {
    this._loading.set(true);
    try {
      const { data, error } = await this.supabase.client.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };

      this._session.set(data.session);
      this._user.set(data.user);
      await this.redirectByRole();
      return { error: null };
    } catch {
      return { error: 'Connection error — please check your internet.' };
    } finally {
      this._loading.set(false);
    }
  }

  async loginWithGoogle(): Promise<{ error: string | null }> {
    try {
      const { error } = await this.supabase.client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      return { error: error?.message ?? null };
    } catch {
      return { error: 'Google sign-in failed.' };
    }
  }

  async logout(): Promise<void> {
    // Remove the demo key FIRST so the SIGNED_OUT event doesn't restore it
    localStorage.removeItem(DEMO_USER_KEY);
    await this.supabase.client.auth.signOut();
    this._session.set(null);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  // ── Role-based redirect ───────────────────────────────────
  async redirectByRole(): Promise<void> {
    const r = this.role();
    if (r === 'admin')      this.router.navigate(['/admin/dashboard']);
    else if (r === 'recruiter') this.router.navigate(['/employer']);
    else                    this.router.navigate(['/student/onboarding']);
  }

  // ── Simulated role toggle for hackathon demo ─────────────
  setDemoRole(role: UserRole): void {
    const existing = this._user();
    if (existing) {
      // A user is already signed in — just swap the role locally
      (existing as User & { user_metadata: Record<string, unknown> }).user_metadata['role'] = role;
      this._user.set({ ...existing });
    } else {
      // No real session — synthesize a fake demo user so the demo
      // buttons work standalone (no Supabase login required).
      const demoUser = {
        id: `demo-${role}`,
        email: `${role}@demo.talentbank`,
        user_metadata: { role, name: `Demo ${role}` },
        app_metadata: {},
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      } as unknown as User;
      this._user.set(demoUser);
    }
    // Persist so the demo session survives full page reloads / refreshes
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(this._user()));
    this._loading.set(false);
  }

  /** Restore a previously-selected demo user from localStorage (if any). */
  private restoreDemoUser(): User | null {
    const cached = localStorage.getItem(DEMO_USER_KEY);
    if (!cached) return null;
    try {
      return JSON.parse(cached) as User;
    } catch {
      return null;
    }
  }
}
