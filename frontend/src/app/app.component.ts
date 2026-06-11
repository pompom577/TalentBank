// ============================================================
// AppComponent — root component with nav bar (Person D)
// ============================================================
import { Component, computed } from '@angular/core';

import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthStore } from './core/stores/auth.store';
import { OfflineBannerComponent } from './shared/components/offline-banner.component';
import { ToastService } from './shared/toast.service';
import { UserRole } from './shared/models/models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterModule, ButtonModule, OfflineBannerComponent],
  template: `
    <app-offline-banner />

    <div class="toast-stack">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class.error]="t.tone === 'error'" [class.info]="t.tone === 'info'">
          <i class="pi" [class.pi-check-circle]="t.tone === 'success'"
             [class.pi-times-circle]="t.tone === 'error'"
             [class.pi-info-circle]="t.tone === 'info'"></i>
          <span>{{ t.text }}</span>
        </div>
      }
    </div>

    @if (auth.isAuthenticated()) {
      <nav class="main-nav anim-fade">
        <div class="nav-brand">
          <span class="brand-mark anim-pulse">TB</span>
          <span class="brand-name font-display">Talent<span class="gradient-text">Bank</span></span>
        </div>

        <div class="nav-links">
          @if (auth.role() === 'candidate') {
            <a routerLink="/student/onboarding" routerLinkActive="active">Onboarding</a>
            <a routerLink="/student/jobs"       routerLinkActive="active">Jobs</a>
            <a routerLink="/student/sessions"   routerLinkActive="active">Sessions</a>
          }
          @if (auth.role() === 'recruiter') {
            <a routerLink="/employer/booth"      routerLinkActive="active">My Booth</a>
            <a routerLink="/employer/search"     routerLinkActive="active">Magic Search</a>
            <a routerLink="/employer/applicants" routerLinkActive="active">Applicants</a>
          }
          @if (auth.role() === 'admin') {
            <a routerLink="/admin/dashboard"  routerLinkActive="active">Dashboard</a>
            <a routerLink="/admin/companies"  routerLinkActive="active">Companies</a>
            <a routerLink="/admin/users"      routerLinkActive="active">Users</a>
            <a routerLink="/admin/slots"      routerLinkActive="active">Slots</a>
          }
        </div>

        <div class="nav-right">
          <!-- Hackathon demo role switcher in nav bar -->
          <div class="demo-toggle">
            @for (role of demoRoles; track role) {
              <button
                class="role-btn"
                [class.active]="auth.role() === role"
                (click)="auth.setDemoRole(role); auth.redirectByRole()"
              >{{ role }}</button>
            }
          </div>
          <span class="nav-user">{{ auth.displayName() }}</span>
          <p-button
            icon="pi pi-sign-out"
            [text]="true"
            severity="secondary"
            (onClick)="auth.logout()"
          />
        </div>
      </nav>
    }

    <main class="app-main"><router-outlet /></main>
  `,
  styles: [`
    :host { display: block; }

    .main-nav {
      height: 62px;
      display: flex; align-items: center; gap: 1rem;
      padding: 0 1.5rem;
      background: linear-gradient(180deg, rgba(18,10,14,.92), rgba(10,6,8,.86));
      border-bottom: 1px solid rgba(244,63,94,.18);
      backdrop-filter: blur(14px);
      position: sticky; top: 0; z-index: 100;
      font-family: 'DM Sans', sans-serif;
    }
    .main-nav::after {
      content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 1px;
      background: linear-gradient(90deg, transparent, rgba(244,63,94,.6), transparent);
    }

    .nav-brand {
      display: flex; align-items: center; gap: .55rem;
      font-weight: 800; font-size: 1.05rem; color: #f5f3f4;
      flex-shrink: 0;
    }
    .brand-mark {
      width: 34px; height: 34px; border-radius: 10px;
      background: linear-gradient(135deg, #f43f5e, #e11d48 55%, #9f1239);
      display: flex; align-items: center; justify-content: center;
      font-size: .72rem; font-weight: 900; color: #fff;
      box-shadow: 0 6px 18px -4px rgba(225,29,72,.6);
    }

    .nav-links { display: flex; align-items: center; gap: .25rem; flex: 1; }
    .nav-links a {
      position: relative; font-size: .84rem; font-weight: 600;
      color: #9b8e93; text-decoration: none;
      padding: .4rem .85rem; border-radius: 9px; transition: all .18s;
    }
    .nav-links a:hover { color: #f5f3f4; background: rgba(255,255,255,.05); }
    .nav-links a.active { color: #fda4af; background: rgba(244,63,94,.12); }
    .nav-links a.active::after {
      content: ''; position: absolute; left: 18%; right: 18%; bottom: 2px; height: 2px;
      border-radius: 2px; background: linear-gradient(90deg, #fb7185, #e11d48);
    }

    .nav-right { display: flex; align-items: center; gap: .75rem; margin-left: auto; }

    .demo-toggle {
      display: flex; align-items: center; gap: .25rem;
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 9px; padding: .22rem;
    }
    .role-btn {
      font-size: .7rem; font-weight: 600; padding: .25rem .6rem; text-transform: capitalize;
      border: none; background: none; color: #9b8e93;
      border-radius: 7px; cursor: pointer; transition: all .18s;
    }
    .role-btn.active { background: linear-gradient(135deg, rgba(244,63,94,.3), rgba(225,29,72,.18)); color: #fecdd3; }
    .role-btn:hover:not(.active) { background: rgba(255,255,255,.06); color: #cbb8bd; }

    .nav-user { font-size: .82rem; color: #9b8e93; font-weight: 600; }

    .app-main { display: block; animation: fadeIn .5s ease both; }

    .toast-stack { position: fixed; top: 1rem; right: 1rem; z-index: 1000; display: flex; flex-direction: column; gap: .5rem; }
    .toast {
      display: flex; align-items: center; gap: .6rem;
      padding: .8rem 1.1rem; border-radius: 12px; font-size: .85rem; font-weight: 600; color: #fff;
      background: linear-gradient(135deg, #16a34a, #15803d);
      box-shadow: 0 12px 30px -8px rgba(0,0,0,.5);
      animation: slideInLeft .3s cubic-bezier(.22,1,.36,1) both;
    }
    .toast.error { background: linear-gradient(135deg, #e11d48, #9f1239); }
    .toast.info  { background: linear-gradient(135deg, #475569, #334155); }
    .toast i { font-size: 1rem; }
  `],
})
export class AppComponent {
  readonly demoRoles: UserRole[] = ['candidate', 'recruiter', 'admin'];
  constructor(readonly auth: AuthStore, readonly toast: ToastService) {}
}
