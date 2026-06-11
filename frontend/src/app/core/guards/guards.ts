// ============================================================
// Guards — AuthGuard + RoleGuard (Person D)
// Consumed by: Person B (/student routes), Person C (/employer routes)
// ============================================================
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../stores/auth.store';
import { UserRole } from '../../shared/models/models';
import { SupabaseService } from '../services/supabase.service';

// ── AuthGuard ─────────────────────────────────────────────
// Redirects unauthenticated users to /login
export const authGuard: CanActivateFn = async (_route, _state) => {
  const auth   = inject(AuthStore);
  const router = inject(Router);

  // Wait for session restoration to complete
  if (auth.isLoading()) {
    await waitUntilLoaded(auth);
  }

  if (!auth.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }
  return true;
};

// ── EventGuard ────────────────────────────────────────────
// Blocks login if the event is not yet open (checks event_config)
export const eventOpenGuard: CanActivateFn = async (_route, _state) => {
  const router  = inject(Router);
  const supabase = inject(SupabaseService);
  try {
    const { data, error } = await supabase.client
      .from('event_config')
      .select('event_open')
      .single();
    // error means Supabase is unreachable (network failure, bad URL, etc.) — allow through
    if (error) return true;
    if (!data?.event_open) {
      router.navigate(['/event-closed']);
      return false;
    }
  } catch {
    // fetch threw (e.g. CORS hard-block) — allow through
  }
  return true;
};

// ── RoleGuard factory ────────────────────────────────────
// Usage in routes: canActivate: [authGuard, roleGuard('admin')]
export const roleGuard = (requiredRole: UserRole): CanActivateFn => {
  return async (_route, _state) => {
    const auth   = inject(AuthStore);
    const router = inject(Router);

    // Wait for session restoration so role() isn't read before it's populated
    if (auth.isLoading()) {
      await waitUntilLoaded(auth);
    }

    // Hackathon demo: allow simulated role from nav toggle
    const currentRole = auth.role();

    if (currentRole !== requiredRole) {
      // Redirect to own dashboard instead of blank page
      switch (currentRole) {
        case 'admin':     router.navigate(['/admin/dashboard']); break;
        case 'recruiter': router.navigate(['/employer']);        break;
        default:          router.navigate(['/student/onboarding']); break;
      }
      return false;
    }
    return true;
  };
};

// ── Utility ───────────────────────────────────────────────
function waitUntilLoaded(auth: AuthStore): Promise<void> {
  return new Promise((resolve) => {
    const interval = setInterval(() => {
      if (!auth.isLoading()) {
        clearInterval(interval);
        resolve();
      }
    }, 50);
  });
}
