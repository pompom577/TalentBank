import { AfterViewChecked, Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatStore } from '../chat.store';
import { ToastService } from '../../../shared/toast.service';

/** Substory 4.1–4.3 — virtual booth with Overview / Open Roles / Live Chat. */
@Component({
  selector: 'app-booth',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page">
      <header class="banner glass-card anim-fade-up">
        <div class="logo anim-pulse">GR</div>
        <div>
          <span class="brand-chip">Gold Booth</span>
          <h1 class="title font-display">Grab <span class="gradient-text">Engineering.</span></h1>
          <p class="sub">Southeast Asia's leading superapp. We're hiring across ML, platform and mobile.</p>
        </div>
      </header>

      <nav class="tabs anim-fade-up d-1">
        @for (t of tabs; track t) {
          <button class="tab" [class.on]="tab() === t" (click)="tab.set(t)">{{ t }}</button>
        }
      </nav>

      <section class="glass-card panel anim-scale">
        @switch (tab()) {
          @case ('Overview') {
            <p class="body">Grab connects millions across the region with rides, deliveries and financial
              services. Our engineering org ships at scale with Go, TypeScript and a heavy ML investment.
              Drop by to chat with our recruiters about graduate roles and internships.</p>
            <div class="facts">
              <div class="fact"><strong class="gradient-text">8,000+</strong><span>Engineers</span></div>
              <div class="fact"><strong class="gradient-text">12</strong><span>Open roles</span></div>
              <div class="fact"><strong class="gradient-text">4.6★</strong><span>Glassdoor</span></div>
            </div>
          }
          @case ('Open Roles') {
            <div class="roles">
              @for (r of roles; track r.title) {
                <div class="role">
                  <div><h3 class="font-display">{{ r.title }}</h3><p class="meta">{{ r.tag }}</p></div>
                  <button class="btn-glow apply" [disabled]="applied().has(r.title)" (click)="apply(r.title)">
                    {{ applied().has(r.title) ? '✓ Applied' : 'Apply →' }}
                  </button>
                </div>
              }
            </div>
          }
          @case ('Live Chat') {
            <div class="chat">
              <div #scroll class="msgs">
                @for (m of chat.messages(); track m.id) {
                  <div class="msg" [class.me]="m.role === 'recruiter'">
                    <div class="bubble">{{ m.message }}</div>
                    <span class="ts">{{ m.created_at | date: 'shortTime' }}</span>
                  </div>
                }
              </div>
              <div class="composer">
                <input [(ngModel)]="input" placeholder="Type a message…" (keyup.enter)="send()" />
                <button class="btn-glow" [disabled]="!input.trim()" (click)="send()"><i class="pi pi-send"></i></button>
              </div>
            </div>
          }
        }
      </section>
    </div>
  `,
  styles: [`
    .page { max-width: 920px; margin: 0 auto; padding: 2.5rem 1.5rem 5rem; }
    .banner { display: flex; gap: 1.4rem; align-items: center; padding: 1.8rem; margin-bottom: 1.25rem; }
    .logo { width: 76px; height: 76px; border-radius: 18px; background: var(--grad-brand); color: #fff; display: flex;
      align-items: center; justify-content: center; font-size: 1.6rem; font-weight: 900; box-shadow: var(--glow-brand); flex-shrink: 0; }
    .title { font-size: clamp(32px,5vw,56px); line-height: 1; margin: .5rem 0 .3rem; }
    .sub { color: var(--text-muted); max-width: 36rem; }
    .tabs { display: flex; gap: .4rem; margin-bottom: 1rem; }
    .tab { font-size: .82rem; font-weight: 600; padding: .55rem 1.1rem; border-radius: 10px; cursor: pointer;
      background: var(--surface-2); border: 1px solid var(--border); color: var(--text-muted); transition: all .18s; }
    .tab:hover { color: var(--text); } .tab.on { background: var(--grad-brand); color: #fff; border-color: transparent; box-shadow: var(--glow-brand); }
    .panel { padding: 1.8rem; }
    .body { color: #c9bcc0; line-height: 1.7; }
    .facts { display: flex; gap: 1rem; margin-top: 1.5rem; }
    .fact { flex: 1; text-align: center; padding: 1rem; border-radius: 14px; background: var(--surface-2); border: 1px solid var(--border); }
    .fact strong { display: block; font-size: 1.8rem; font-family: 'Sora', sans-serif; } .fact span { font-size: .72rem; color: var(--text-muted); }
    .roles { display: flex; flex-direction: column; gap: .75rem; }
    .role { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.2rem; border-radius: 12px;
      background: var(--surface-2); border: 1px solid var(--border); }
    .role h3 { font-size: 1.05rem; } .meta { font-size: .72rem; color: var(--text-muted); margin-top: .2rem; }
    .apply { padding: .45rem .9rem; font-size: .78rem; }
    .chat { display: flex; flex-direction: column; height: 420px; }
    .msgs { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: .75rem; padding-right: .4rem; }
    .msg { max-width: 78%; } .msg.me { align-self: flex-end; text-align: right; }
    .bubble { display: inline-block; padding: .6rem .9rem; border-radius: 14px; font-size: .88rem; line-height: 1.4;
      background: var(--surface-2); border: 1px solid var(--border); color: var(--text); }
    .msg.me .bubble { background: var(--grad-brand); color: #fff; border-color: transparent; }
    .ts { display: block; font-size: .62rem; color: var(--text-muted); margin-top: .25rem; }
    .composer { display: flex; gap: .6rem; margin-top: 1rem; }
    .composer input { flex: 1; padding: .7rem .9rem; border-radius: 10px; background: var(--surface-2);
      border: 1px solid var(--border-strong); color: var(--text); }
    .composer input:focus { outline: none; border-color: var(--brand-500); box-shadow: var(--ring-brand); }
    .composer button { padding: .6rem 1rem; }
  `],
})
export class BoothComponent implements AfterViewChecked {
  readonly chat = inject(ChatStore);
  private readonly toast = inject(ToastService);
  @ViewChild('scroll') private scroll?: ElementRef<HTMLDivElement>;

  readonly tabs = ['Overview', 'Open Roles', 'Live Chat'] as const;
  readonly tab = signal<(typeof this.tabs)[number]>('Overview');
  readonly applied = signal<Set<string>>(new Set());
  input = '';

  apply(title: string) {
    this.applied.update((s) => new Set(s).add(title));
    this.toast.show(`Application sent for ${title}`, 'success');
  }

  readonly roles = [
    { title: 'ML Engineering Intern', tag: 'Internship · Petaling Jaya' },
    { title: 'Software Engineer, Platform', tag: 'Full-time · Kuala Lumpur' },
    { title: 'Mobile Engineer (Android)', tag: 'Full-time · Remote' },
  ];

  ngAfterViewChecked() {
    if (this.scroll) this.scroll.nativeElement.scrollTop = this.scroll.nativeElement.scrollHeight;
  }

  send() {
    if (!this.input.trim()) return;
    this.chat.sendMessage(this.input);
    this.input = '';
  }
}
