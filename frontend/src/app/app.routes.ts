// ============================================================
// App Routes — Full routing config (Person D)
// ============================================================
import { Routes } from '@angular/router';
import { authGuard, roleGuard, eventOpenGuard } from './core/guards/guards';

export const routes: Routes = [
  // ── Default redirect ──────────────────────────────────────
  { path: '', redirectTo: '/login', pathMatch: 'full' },

  // ── Auth ──────────────────────────────────────────────────
  {
    path: 'login',
    canActivate: [eventOpenGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'auth/callback',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'event-closed',
    loadComponent: () =>
      import('./features/auth/event-closed/event-closed.component').then(
        (m) => m.EventClosedComponent
      ),
  },

  // ── Admin routes (/admin) ──────────────────────────────────
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('admin')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/admin/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
      },
      {
        path: 'companies',
        loadComponent: () =>
          import('./features/admin/companies/companies.component').then(
            (m) => m.CompaniesComponent
          ),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/admin/users/users.component').then(
            (m) => m.UsersComponent
          ),
      },
      {
        path: 'slots',
        loadComponent: () =>
          import('./features/admin/slots/slots.component').then(
            (m) => m.SlotsComponent
          ),
      },
    ],
  },

  // ── Student routes (/student) — provided by Person B ──────
  {
    path: 'student',
    canActivate: [authGuard, roleGuard('candidate')],
    children: [
      { path: '', redirectTo: 'onboarding', pathMatch: 'full' },
      {
        path: 'onboarding',
        loadComponent: () =>
          import('./features/student/onboarding/onboarding.component').then(
            (m) => m.OnboardingComponent
          ),
      },
      {
        path: 'jobs',
        loadComponent: () =>
          import('./features/student/jobs/jobs.component').then(
            (m) => m.JobsComponent
          ),
      },
      {
        path: 'sessions',
        loadComponent: () =>
          import('./features/student/sessions/sessions.component').then(
            (m) => m.SessionsComponent
          ),
      },
    ],
  },

  // ── Employer routes (/employer) — provided by Person C ────
  {
    path: 'employer',
    canActivate: [authGuard, roleGuard('recruiter')],
    children: [
      { path: '', redirectTo: 'booth', pathMatch: 'full' },
      {
        path: 'booth',
        loadComponent: () =>
          import('./features/employer/booth/booth.component').then(
            (m) => m.BoothComponent
          ),
      },
      {
        path: 'search',
        loadComponent: () =>
          import('./features/employer/search/search.component').then(
            (m) => m.SearchComponent
          ),
      },
      {
        path: 'applicants',
        loadComponent: () =>
          import('./features/employer/applicants/applicants.component').then(
            (m) => m.ApplicantsComponent
          ),
      },
    ],
  },

  // ── Wildcard ───────────────────────────────────────────────
  { path: '**', redirectTo: '/login' },
];
