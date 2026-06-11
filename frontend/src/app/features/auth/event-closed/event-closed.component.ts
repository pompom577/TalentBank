// ============================================================
// EventClosedComponent — shown when event_config.event_open = false
// ============================================================
import { Component } from '@angular/core';


@Component({
  selector: 'app-event-closed',
  standalone: true,
  imports: [],
  template: `
    <div class="closed-root">
      <div class="closed-card">
        <div class="icon">🔒</div>
        <h1>Event Not Yet Open</h1>
        <p>The TalentBank Career Fair 2026 hasn't started yet.<br>
           Please check back on the event day.</p>
        <div class="date-pill">📅 Coming soon</div>
      </div>
    </div>
  `,
  styles: [`
    .closed-root {
      min-height: 100vh; background: #050810;
      display: flex; align-items: center; justify-content: center;
      font-family: 'DM Sans', sans-serif;
    }
    .closed-card {
      text-align: center; padding: 3rem;
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 20px; max-width: 420px;
    }
    .icon { font-size: 3rem; margin-bottom: 1rem; }
    h1 { color: #f1f5f9; font-size: 1.5rem; font-weight: 800; margin: 0 0 .75rem; }
    p  { color: #64748b; font-size: .9rem; line-height: 1.6; margin: 0 0 1.5rem; }
    .date-pill {
      display: inline-block; font-size: .82rem;
      background: rgba(225,29,72,.1); border: 1px solid rgba(225,29,72,.3);
      color: #fda4af; padding: .4rem 1rem; border-radius: 99px;
    }
  `],
})
export class EventClosedComponent {}
