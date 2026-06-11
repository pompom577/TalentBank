// ============================================================
// SupabaseService — singleton Supabase JS client (Person D)
// Consumed by Person B, C, and D
// ============================================================
import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient;

  constructor() {
    this.client = createClient(
      environment.supabaseUrl,
      environment.supabaseAnonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          // Replace Supabase's cross-tab Navigator LockManager lock with a
          // per-tab no-op. The default lock deadlocks when several tabs/windows
          // (e.g. VS Code Simple Browser + external browser) run the app at once,
          // which leaves the auth init hanging and the page blank.
          lock: async (_name, _acquireTimeout, fn) => fn(),
        },
      }
    );
  }

  /** Convenience getter so callers can do supabaseService.db.from(...) */
  get db(): SupabaseClient {
    return this.client;
  }
}
