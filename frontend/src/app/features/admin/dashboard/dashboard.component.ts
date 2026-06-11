// ============================================================
// DashboardComponent — /admin/dashboard (Person D)
// Live Hype screen with real-time animated metric counters
// ============================================================
import { Component, OnDestroy, computed, signal } from '@angular/core';

import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { BadgeModule } from 'primeng/badge';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { AdminStore } from '../../../core/stores/admin.store';
import { AuthStore } from '../../../core/stores/auth.store';
import { CountUpDirective } from '../../../shared/count-up.directive';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterModule, CardModule, ChartModule, BadgeModule, TagModule, ButtonModule, CountUpDirective],
  template: `
    <div class="dashboard-root">
      <!-- Header -->
      <header class="dash-header">
        <div class="header-left">
          <div class="brand-pill">
            <span class="brand-dot"></span>
            <span>TalentBank Career Fair 2026</span>
          </div>
          <h1 class="dash-title">Live Event Dashboard</h1>
        </div>
        <div class="header-right">
          @if (!admin.wsConnected()) {
            <div class="stale-banner">
              <span class="pi pi-wifi"></span>
              Live updates paused — showing cached data
              <button class="reconnect-btn" (click)="admin.reconnect()">Reconnect</button>
            </div>
          }
          @if (admin.isOfflineMode()) {
            <div class="offline-badge">
              <span class="pi pi-database"></span> Demo mode — using cached data
            </div>
          }
          <div class="live-dot" [class.live]="admin.wsConnected()">
            <span class="pulse"></span>
            {{ admin.wsConnected() ? 'LIVE' : 'OFFLINE' }}
          </div>
        </div>
      </header>

      @if (admin.isLoading()) {
        <div class="loading-state">
          <span class="pi pi-spin pi-spinner" style="font-size: 2rem; color: #e11d48"></span>
          <p>Connecting to live feed…</p>
        </div>
      } @else {
        <!-- KPI counters row -->
        <div class="kpi-grid">
          @for (kpi of kpiCards(); track kpi.label) {
            <div class="kpi-card">
              <div class="kpi-icon" [style.background]="kpi.color">
                <span [class]="'pi ' + kpi.icon"></span>
              </div>
              <div class="kpi-body">
                <div class="kpi-value counter" [countUp]="kpi.value"></div>
                <div class="kpi-label">{{ kpi.label }}</div>
              </div>
              <div class="kpi-trend">↑</div>
            </div>
          }
        </div>

        <!-- Bottom row: chart + leaderboard -->
        <div class="bottom-grid">
          <!-- Applications over time chart -->
          <div class="chart-card">
            <div class="card-header">
              <span class="card-title">Applications Over Time</span>
              <span class="card-badge">Today</span>
            </div>
            <p-chart type="line" [data]="chartData()" [options]="chartOptions" height="220px" />
          </div>

          <!-- Top Booths leaderboard -->
          <div class="leaderboard-card">
            <div class="card-header">
              <span class="card-title">Top Booths by Traffic</span>
              <span class="card-badge">Live</span>
            </div>
            <div class="leaderboard-list">
              @for (booth of admin.topBooths(); track booth.booth_id; let i = $index) {
                <div class="leaderboard-row">
                  <div class="rank" [class]="'rank-' + (i + 1)">{{ i + 1 }}</div>
                  <div class="booth-name">{{ booth.company }}</div>
                  <div class="visit-bar-wrap">
                    <div
                      class="visit-bar"
                      [style.width.%]="barWidth(booth.visits)"
                    ></div>
                  </div>
                  <div class="visit-count">{{ booth.visits }}</div>
                </div>
              }
              @empty {
                <p class="empty-state">No booth data yet</p>
              }
            </div>
          </div>
        </div>

        <!-- Admin nav shortcuts -->
        <div class="admin-nav-row">
          <a routerLink="/admin/companies" class="nav-chip">
            <span class="pi pi-building"></span> Companies
          </a>
          <a routerLink="/admin/users" class="nav-chip">
            <span class="pi pi-users"></span> Users
          </a>
          <a routerLink="/admin/slots" class="nav-chip">
            <span class="pi pi-calendar"></span> Mentor Slots
          </a>
          <button class="nav-chip danger" (click)="auth.logout()">
            <span class="pi pi-sign-out"></span> Logout
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard-root {
      min-height: 100vh;
      background: #050810;
      padding: 1.5rem;
      font-family: 'DM Sans', sans-serif;
      color: #e2e8f0;
    }

    /* ── Header ── */
    .dash-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      flex-wrap: wrap; gap: 1rem;
      margin-bottom: 2rem;
    }
    .brand-pill {
      display: inline-flex; align-items: center; gap: .5rem;
      font-size: .75rem; color: #64748b;
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.08);
      padding: .3rem .75rem; border-radius: 99px; margin-bottom: .5rem;
    }
    .brand-dot {
      width: 7px; height: 7px; border-radius: 50%;
      background: #e11d48; animation: pulse 2s infinite;
    }
    .dash-title { font-size: 1.75rem; font-weight: 800; margin: 0; }

    .header-right { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; }

    .stale-banner {
      display: flex; align-items: center; gap: .5rem;
      background: rgba(245,158,11,.1); border: 1px solid rgba(245,158,11,.3);
      color: #fbbf24; font-size: .8rem; padding: .4rem .8rem; border-radius: 8px;
    }
    .offline-badge {
      display: flex; align-items: center; gap: .4rem;
      background: rgba(100,116,139,.15); border: 1px solid rgba(100,116,139,.3);
      color: #94a3b8; font-size: .78rem; padding: .4rem .8rem; border-radius: 8px;
    }
    .reconnect-btn {
      background: rgba(245,158,11,.2); border: 1px solid #fbbf24;
      color: #fbbf24; font-size: .75rem; padding: .15rem .5rem;
      border-radius: 5px; cursor: pointer; margin-left: .4rem;
    }

    .live-dot {
      display: flex; align-items: center; gap: .5rem;
      font-size: .75rem; font-weight: 700; letter-spacing: .08em;
      padding: .4rem .9rem; border-radius: 99px;
      background: rgba(239,68,68,.1); border: 1px solid rgba(239,68,68,.3);
      color: #f87171;
    }
    .live-dot.live {
      background: rgba(34,197,94,.1); border-color: rgba(34,197,94,.3); color: #4ade80;
    }
    .pulse {
      width: 8px; height: 8px; border-radius: 50%; background: currentColor;
      animation: pulse 1.5s infinite;
    }

    /* ── KPI Grid ── */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem; margin-bottom: 1.5rem;
    }
    .kpi-card {
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 16px; padding: 1.25rem;
      display: flex; align-items: center; gap: 1rem;
      transition: transform .2s, border-color .2s;
    }
    .kpi-card:hover { transform: translateY(-2px); border-color: rgba(225,29,72,.3); }
    .kpi-icon {
      width: 48px; height: 48px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.2rem; flex-shrink: 0;
    }
    .kpi-value {
      font-size: 2rem; font-weight: 800; line-height: 1;
      background: linear-gradient(135deg, #f1f5f9, #94a3b8);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .kpi-label { font-size: .78rem; color: #64748b; margin-top: .25rem; }
    .kpi-trend { margin-left: auto; color: #4ade80; font-size: .85rem; }

    /* ── Bottom grid ── */
    .bottom-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem; margin-bottom: 1.5rem;
    }
    @media (max-width: 900px) { .bottom-grid { grid-template-columns: 1fr; } }

    .chart-card, .leaderboard-card {
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 16px; padding: 1.25rem;
    }
    .card-header {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 1rem;
    }
    .card-title { font-weight: 600; font-size: .95rem; }
    .card-badge {
      font-size: .68rem; font-weight: 700; letter-spacing: .05em;
      background: rgba(225,29,72,.15); border: 1px solid rgba(225,29,72,.3);
      color: #fda4af; padding: .2rem .6rem; border-radius: 99px;
    }

    /* ── Leaderboard ── */
    .leaderboard-list { display: flex; flex-direction: column; gap: .6rem; }
    .leaderboard-row { display: flex; align-items: center; gap: .75rem; }
    .rank {
      width: 24px; height: 24px; border-radius: 6px;
      display: flex; align-items: center; justify-content: center;
      font-size: .75rem; font-weight: 800; flex-shrink: 0;
      background: rgba(255,255,255,.06); color: #94a3b8;
    }
    .rank-1 { background: rgba(251,191,36,.15); color: #fbbf24; }
    .rank-2 { background: rgba(148,163,184,.15); color: #cbd5e1; }
    .rank-3 { background: rgba(180,83,9,.15); color: #d97706; }
    .booth-name { font-size: .82rem; min-width: 140px; color: #e2e8f0; }
    .visit-bar-wrap {
      flex: 1; height: 6px; background: rgba(255,255,255,.06);
      border-radius: 99px; overflow: hidden;
    }
    .visit-bar {
      height: 100%;
      background: linear-gradient(90deg, #e11d48, #f43f5e);
      border-radius: 99px;
      transition: width .5s ease;
    }
    .visit-count { font-size: .82rem; font-weight: 700; color: #fda4af; min-width: 30px; text-align: right; }

    /* ── Nav row ── */
    .admin-nav-row { display: flex; gap: .75rem; flex-wrap: wrap; }
    .nav-chip {
      display: flex; align-items: center; gap: .4rem;
      font-size: .82rem; padding: .5rem 1rem; border-radius: 10px;
      background: rgba(255,255,255,.05);
      border: 1px solid rgba(255,255,255,.1);
      color: #94a3b8; text-decoration: none; cursor: pointer;
      transition: all .15s;
    }
    .nav-chip:hover { background: rgba(225,29,72,.15); border-color: #e11d48; color: #fda4af; }
    .nav-chip.danger:hover { background: rgba(239,68,68,.15); border-color: #ef4444; color: #fca5a5; }

    .loading-state {
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; gap: 1rem; padding: 4rem;
      color: #64748b;
    }
    .empty-state { color: #475569; font-size: .82rem; text-align: center; padding: 1rem; }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: .4; }
    }
  `],
})
export class DashboardComponent {
  readonly chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#64748b' } },
      y: { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#64748b' } },
    },
  };

  readonly chartData = computed(() => ({
    labels:   this.admin.chartData().map((d) => d.hour),
    datasets: [{
      data:            this.admin.chartData().map((d) => d.count),
      borderColor:     '#e11d48',
      backgroundColor: 'rgba(225,29,72,.1)',
      fill:            true,
      tension:         0.4,
      pointBackgroundColor: '#e11d48',
    }],
  }));

  readonly kpiCards = computed(() => [
    { label: 'Total Logins',     value: this.admin.totalLogins(),    icon: 'pi-sign-in',  color: 'rgba(225,29,72,.2)'  },
    { label: 'Resumes Parsed',   value: this.admin.resumesParsed(),  icon: 'pi-file',     color: 'rgba(244,63,94,.2)'  },
    { label: 'Active Sessions',  value: this.admin.activeSessions(), icon: 'pi-users',    color: 'rgba(34,197,94,.2)'   },
    { label: 'Mentor Bookings',  value: this.admin.mentorBookings(), icon: 'pi-calendar-plus', color: 'rgba(245,158,11,.2)' },
  ]);

  constructor(
    readonly admin: AdminStore,
    readonly auth: AuthStore,
  ) {}

  barWidth(visits: number): number {
    const max = Math.max(...this.admin.topBooths().map((b) => b.visits), 1);
    return Math.round((visits / max) * 100);
  }
}
