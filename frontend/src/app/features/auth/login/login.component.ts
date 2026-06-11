// ============================================================
// LoginComponent — /login page (Person D)
// ============================================================
import { Component, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { MessageModule } from 'primeng/message';
import { DividerModule } from 'primeng/divider';
import { AuthStore } from '../../../core/stores/auth.store';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    FormsModule,
    RouterModule,
    ButtonModule,
    InputTextModule,
    PasswordModule,
    MessageModule,
    DividerModule
],
  template: `
    <div class="login-root">
      <!-- Background decorative elements -->
      <div class="bg-mesh"></div>
      <div class="bg-grid"></div>

      <div class="login-card">
        <!-- Logo / Brand -->
        <div class="brand">
          <div class="brand-mark">TB</div>
          <div class="brand-text">
            <span class="brand-title">TalentBank</span>
            <span class="brand-sub">Career Fair 2026</span>
          </div>
        </div>

        <h1 class="heading">Welcome back</h1>
        <p class="subheading">Sign in to access the platform</p>

        <!-- Error message -->
        @if (errorMsg()) {
          <p-message severity="error" [text]="errorMsg()!" styleClass="w-full mb-4" />
        }

        <!-- Email/Password form -->
        <div class="form-group">
          <label for="email">Email address</label>
          <input
            id="email"
            pInputText
            type="email"
            [(ngModel)]="email"
            placeholder="you@example.com"
            class="w-full"
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="password">Password</label>
          <p-password
            inputId="password"
            [(ngModel)]="password"
            placeholder="••••••••"
            [feedback]="false"
            [toggleMask]="true"
            styleClass="w-full"
            inputStyleClass="w-full"
            (keyup.enter)="onLogin()"
          />
        </div>

        <p-button
          label="Sign in"
          [loading]="auth.isLoading()"
          (onClick)="onLogin()"
          styleClass="w-full login-btn"
        />

        <p-divider align="center">
          <span class="divider-text">or continue with</span>
        </p-divider>

        <p-button
          label="Sign in with Google"
          icon="pi pi-google"
          severity="secondary"
          [outlined]="true"
          (onClick)="onGoogleLogin()"
          styleClass="w-full"
        />

        <!-- Hackathon demo role switcher -->
        <div class="demo-toggle">
          <span class="demo-label">Demo role:</span>
          <button class="demo-btn" (click)="setDemoRole('candidate')">Candidate</button>
          <button class="demo-btn" (click)="setDemoRole('recruiter')">Recruiter</button>
          <button class="demo-btn" (click)="setDemoRole('admin')">Admin</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .login-root {
      min-height: 100vh;
      background: #0a0e1a;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
      font-family: 'DM Sans', sans-serif;
    }

    .bg-mesh {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse 80% 60% at 20% 40%, rgba(225,29,72,0.15) 0%, transparent 60%),
                  radial-gradient(ellipse 60% 50% at 80% 70%, rgba(244,63,94,0.12) 0%, transparent 60%);
    }

    .bg-grid {
      position: absolute; inset: 0;
      background-image: linear-gradient(rgba(255,255,255,.03) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(255,255,255,.03) 1px, transparent 1px);
      background-size: 40px 40px;
    }

    .login-card {
      position: relative; z-index: 1;
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.1);
      backdrop-filter: blur(20px);
      border-radius: 20px;
      padding: 2.5rem;
      width: 100%;
      max-width: 420px;
      margin: 1rem;
      box-shadow: 0 24px 64px rgba(0,0,0,.5);
    }

    .brand {
      display: flex; align-items: center; gap: .75rem;
      margin-bottom: 2rem;
    }
    .brand-mark {
      width: 44px; height: 44px;
      background: linear-gradient(135deg, #e11d48, #f43f5e);
      border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-weight: 800; font-size: .9rem; color: #fff;
      letter-spacing: .05em;
    }
    .brand-title { display: block; font-weight: 700; font-size: 1.05rem; color: #f1f5f9; }
    .brand-sub   { display: block; font-size: .75rem; color: #64748b; }

    .heading    { font-size: 1.5rem; font-weight: 700; color: #f1f5f9; margin: 0 0 .25rem; }
    .subheading { font-size: .875rem; color: #64748b; margin: 0 0 1.5rem; }

    .form-group { margin-bottom: 1rem; }
    .form-group label {
      display: block; font-size: .8rem; font-weight: 500;
      color: #94a3b8; margin-bottom: .4rem;
    }

    .login-btn { margin-top: .5rem; }

    .divider-text { font-size: .75rem; color: #475569; }

    .demo-toggle {
      margin-top: 1.5rem;
      display: flex; align-items: center; gap: .5rem;
      flex-wrap: wrap;
    }
    .demo-label { font-size: .7rem; color: #475569; }
    .demo-btn {
      font-size: .7rem; padding: .2rem .6rem;
      border: 1px solid rgba(255,255,255,.15);
      background: rgba(255,255,255,.05);
      color: #94a3b8; border-radius: 6px; cursor: pointer;
      transition: all .15s;
    }
    .demo-btn:hover { background: rgba(225,29,72,.2); border-color: #e11d48; color: #fda4af; }
  `],
})
export class LoginComponent {
  email    = '';
  password = '';
  errorMsg = signal<string | null>(null);

  constructor(readonly auth: AuthStore) {}

  async onLogin(): Promise<void> {
    this.errorMsg.set(null);
    if (!this.email || !this.password) {
      this.errorMsg.set('Please enter your email and password.');
      return;
    }
    const { error } = await this.auth.login(this.email, this.password);
    if (error) this.errorMsg.set(error);
  }

  async onGoogleLogin(): Promise<void> {
    this.errorMsg.set(null);
    const { error } = await this.auth.loginWithGoogle();
    if (error) this.errorMsg.set(error);
  }

  setDemoRole(role: 'candidate' | 'recruiter' | 'admin'): void {
    this.auth.setDemoRole(role);
    this.auth.redirectByRole();
  }
}
