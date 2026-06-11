import { Component, OnInit, inject } from '@angular/core';
import { SessionsStore } from '../sessions.store';
import { StudentApi } from '../student.api';
import { ToastService } from '../../../shared/toast.service';
import { MentorSlot } from '../student.types';

/** Substory 3.2 + 3.3 — mentor booking + My Sessions (1-hour cancel rule). */
@Component({
  selector: 'app-sessions',
  standalone: true,
  imports: [],
  template: `
    <div class="page">
      <header class="head anim-fade-up">
        <span class="brand-chip">Mentor Hot Seats</span>
        <h1 class="title font-display">Book a <span class="gradient-text">mentor.</span></h1>
        <p class="sub">15-minute 1:1s with senior engineers and recruiters. Grab a slot before it's gone.</p>
      </header>

      @if (store.sessions().length) {
        <section class="anim-fade-up d-1">
          <h2 class="section">Your sessions</h2>
          <div class="grid">
            @for (s of store.sessions(); track s.id) {
              <article class="glass-card sess">
                <div class="av">{{ initials(s.mentor_name) }}</div>
                <div class="body">
                  <h3 class="font-display">{{ s.mentor_name }}</h3>
                  <p class="meta">{{ s.mentor_title }} · {{ s.mentor_company }}</p>
                  <p class="time"><i class="pi pi-clock"></i> {{ fmt(s.start_time) }}</p>
                  <a class="meet" [href]="s.meet_link" target="_blank"><i class="pi pi-video"></i> Google Meet</a>
                </div>
                <div class="actions">
                  <span class="pill" [class.locked]="!store.canCancel(s)">{{ store.canCancel(s) ? 'Confirmed' : 'Locked-in' }}</span>
                  <button class="cancel" [disabled]="!store.canCancel(s)" (click)="cancel(s.id)">Cancel</button>
                </div>
              </article>
            }
          </div>
        </section>
      }

      <section class="anim-fade-up d-2">
        <h2 class="section">Available mentors</h2>
        @for (m of store.slotsByMentor(); track m.mentor_id) {
          <article class="glass-card mentor">
            <div class="mhead">
              <div class="av">{{ m.mentor_avatar }}</div>
              <div><h3 class="font-display">{{ m.mentor_name }}</h3>
                <p class="meta">{{ m.mentor_title }} · {{ m.mentor_company }}</p></div>
            </div>
            <div class="slots">
              @for (slot of m.slots; track slot.id) {
                <button class="slot" [disabled]="slot.is_booked" (click)="book(slot)">
                  {{ fmtShort(slot.start_time) }}
                  @if (slot.is_booked) { <span class="taken">booked</span> }
                </button>
              }
            </div>
          </article>
        }
      </section>
    </div>
  `,
  styles: [`
    .page { max-width: 1000px; margin: 0 auto; padding: 2.5rem 1.5rem 5rem; }
    .head { text-align: center; margin-bottom: 2.5rem; }
    .title { font-size: clamp(40px,7vw,80px); line-height: .95; margin: 1rem 0 .5rem; }
    .sub { color: var(--text-muted); max-width: 32rem; margin: 0 auto; }
    .section { font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); margin: 2rem 0 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
    .av { width: 46px; height: 46px; border-radius: 12px; background: var(--grad-brand); color: #fff; display: flex;
      align-items: center; justify-content: center; font-weight: 800; flex-shrink: 0; box-shadow: var(--glow-brand); }
    .sess { display: flex; gap: 1rem; padding: 1.2rem; }
    .body h3 { font-size: 1.1rem; } .meta { font-size: .72rem; color: var(--text-muted); margin: .2rem 0 .5rem; }
    .time { font-size: .8rem; color: #c9bcc0; display: flex; gap: .35rem; align-items: center; }
    .meet { font-size: .78rem; color: #fda4af; display: inline-flex; gap: .35rem; align-items: center; margin-top: .4rem; text-decoration: none; }
    .actions { margin-left: auto; text-align: right; display: flex; flex-direction: column; gap: .5rem; align-items: flex-end; }
    .pill { font-size: .66rem; font-weight: 700; padding: .2rem .55rem; border-radius: 99px; background: rgba(34,197,94,.18); color: #86efac; }
    .pill.locked { background: rgba(255,255,255,.08); color: var(--text-muted); }
    .cancel { font-size: .74rem; font-weight: 600; padding: .35rem .7rem; border-radius: 8px; cursor: pointer;
      background: none; border: 1px solid var(--border-strong); color: var(--text-muted); }
    .cancel:not(:disabled):hover { color: #fb7185; border-color: rgba(244,63,94,.5); }
    .cancel:disabled { opacity: .4; cursor: not-allowed; }
    .mentor { padding: 1.3rem 1.5rem; margin-bottom: 1rem; }
    .mhead { display: flex; gap: .9rem; align-items: center; margin-bottom: 1rem; }
    .mhead h3 { font-size: 1.15rem; }
    .slots { display: flex; flex-wrap: wrap; gap: .5rem; }
    .slot { font-family: ui-monospace, monospace; font-size: .76rem; padding: .5rem .8rem; border-radius: 9px; cursor: pointer;
      background: var(--surface-2); border: 1px solid var(--border-strong); color: var(--text); transition: all .18s; display: inline-flex; gap: .4rem; }
    .slot:not(:disabled):hover { border-color: var(--brand-500); background: var(--grad-brand-soft); }
    .slot:disabled { opacity: .35; cursor: not-allowed; }
    .taken { font-size: .6rem; text-transform: uppercase; color: var(--text-muted); }
  `],
})
export class SessionsComponent implements OnInit {
  readonly store = inject(SessionsStore);
  private readonly api = inject(StudentApi);
  private readonly toast = inject(ToastService);

  async ngOnInit() {
    if (this.store.slots().length === 0) {
      this.store.setLoading(true);
      this.store.setSlots(await this.api.listMentorSlots());
      this.store.setLoading(false);
    }
  }

  async book(slot: MentorSlot) {
    if (slot.is_booked) return;
    try {
      const session = await this.api.bookSlot(slot.id);
      this.store.markBooked(slot.id, session);
      this.toast.show(`Booked ${slot.mentor_name} at ${this.fmtShort(slot.start_time)}`, 'success');
    } catch {
      this.toast.show('That slot was just taken.', 'error');
    }
  }

  async cancel(sessionId: string) {
    const s = this.store.sessions().find((x) => x.id === sessionId);
    if (!s) return;
    await this.api.cancelSlot(s.slot_id);
    this.store.cancelSession(sessionId);
    this.toast.show('Session cancelled', 'info');
  }

  initials(name: string) { return name.split(' ').map((w) => w[0]).slice(0, 2).join(''); }
  fmt(iso: string) { return new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  fmtShort(iso: string) { return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
}
