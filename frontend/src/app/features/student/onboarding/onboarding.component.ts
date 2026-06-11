import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ProfileStore } from '../profile.store';
import { StudentApi } from '../student.api';
import { ToastService } from '../../../shared/toast.service';

/** Substory 1.1 + 1.3 — resume upload (live FastAPI parse) + profile form. */
@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page">
      <header class="head anim-fade-up">
        <span class="brand-chip">Step 01 · AI Resume Parse</span>
        <h1 class="title font-display">Drop your <span class="gradient-text">résumé.</span></h1>
        <p class="sub">We parse it in seconds — extracting skills, university and projects —
          then rank Malaysia's top employers against <em>you</em>.</p>
      </header>

      @if (!profile()) {
        <div class="glass-card drop anim-fade-up d-2"
             [class.drag]="isDragging()"
             (click)="fileInput.click()"
             (dragenter)="setDrag($event, true)" (dragover)="setDrag($event, true)"
             (dragleave)="setDrag($event, false)" (drop)="onDrop($event)">
          <input #fileInput type="file" accept="application/pdf,.pdf" hidden (change)="onPick($event)" />
          @if (isParsing()) {
            <div class="parsing">
              <p class="brand-chip">Parsing · GPT · pgvector</p>
              <h2 class="font-display">Reading <em>{{ fileName() }}</em>…</h2>
              <div class="track"><div class="fill" [style.width.%]="progress()"></div></div>
              <p class="mono">{{ stage() }}</p>
            </div>
          } @else {
            <div class="cta">
              <div class="icon anim-float"><i class="pi pi-cloud-upload"></i></div>
              <h2 class="font-display">Drag it <span class="gradient-text">here.</span></h2>
              <p class="muted">…or click to choose a PDF (max 5MB).</p>
              @if (error()) { <p class="err"><i class="pi pi-exclamation-triangle"></i> {{ error() }}</p> }
            </div>
          }
        </div>
      } @else {
        <div class="glass-card form anim-scale">
          <div class="form-head">
            <h2 class="font-display">Looks <span class="gradient-text">about right?</span></h2>
            <button class="ghost" (click)="reset()"><i class="pi pi-refresh"></i> New PDF</button>
          </div>
          <div class="grid">
            <label>Full name *
              <input [(ngModel)]="p().name" (ngModelChange)="store.updateField('name',$event)" />
            </label>
            <label>Email
              <input [(ngModel)]="p().email" (ngModelChange)="store.updateField('email',$event)" />
            </label>
            <label>University
              <input [(ngModel)]="p().university" (ngModelChange)="store.updateField('university',$event)" />
            </label>
            <label>Graduation year
              <input type="number" [(ngModel)]="p().graduation_year"
                     (ngModelChange)="store.updateField('graduation_year',+$event)" />
            </label>
          </div>
          <label class="block">Skills · comma separated
            <textarea rows="2" [ngModel]="p().skills.join(', ')" (ngModelChange)="onSkills($event)"></textarea>
          </label>
          <div class="chips">
            @for (s of p().skills; track s) { <span class="brand-chip">{{ s }}</span> }
          </div>
          @if (nameError()) { <p class="err"><i class="pi pi-exclamation-triangle"></i> Name is required</p> }
          <button class="btn-glow save" [disabled]="isSaving()" (click)="save()">
            {{ isSaving() ? 'Saving…' : 'Save profile →' }}
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .page { max-width: 980px; margin: 0 auto; padding: 3rem 1.5rem 5rem; }
    .head { text-align: center; margin-bottom: 2.5rem; }
    .title { font-size: clamp(48px, 8vw, 96px); line-height: .95; margin: 1rem 0; }
    .sub { color: var(--text-muted); max-width: 38rem; margin: 0 auto; font-size: 1.05rem; }
    .sub em { color: #fda4af; font-style: italic; }
    .drop { padding: 4rem 2rem; text-align: center; cursor: pointer; border-style: dashed; }
    .drop.drag { border-color: var(--brand-500); background: var(--grad-brand-soft); transform: scale(1.01); }
    .icon { font-size: 2.6rem; color: var(--brand-400); margin-bottom: 1rem; }
    .cta h2, .parsing h2 { font-size: clamp(32px,5vw,56px); margin: .5rem 0; }
    .cta h2 em, .parsing em { font-style: italic; color: #fda4af; }
    .muted { color: var(--text-muted); } .mono { font-family: ui-monospace, monospace; font-size: .75rem; color: var(--text-muted); margin-top: .75rem; }
    .track { height: 6px; border-radius: 99px; background: rgba(255,255,255,.08); overflow: hidden; max-width: 26rem; margin: 1.25rem auto 0; }
    .fill { height: 100%; background: var(--grad-brand); transition: width .4s ease; }
    .err { color: #fb7185; margin-top: 1rem; display: inline-flex; gap: .4rem; align-items: center; font-size: .85rem; }
    .form { padding: 2rem; }
    .form-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
    .form-head h2 { font-size: clamp(28px,4vw,44px); }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    label { display: block; font-size: .78rem; font-weight: 600; color: var(--text-muted); margin-bottom: .9rem; }
    label.block { display: block; }
    input, textarea { width: 100%; margin-top: .35rem; padding: .65rem .8rem; border-radius: 10px;
      background: var(--surface-2); border: 1px solid var(--border-strong); color: var(--text); font-size: .9rem; font-weight: 500; }
    input:focus, textarea:focus { outline: none; border-color: var(--brand-500); box-shadow: var(--ring-brand); }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; margin: .75rem 0 1rem; }
    .ghost { background: none; border: 1px solid var(--border-strong); color: var(--text-muted);
      padding: .45rem .8rem; border-radius: 9px; cursor: pointer; font-size: .8rem; font-weight: 600; }
    .ghost:hover { color: var(--text); border-color: var(--brand-500); }
    .save { margin-top: 1rem; }
    @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }
  `],
})
export class OnboardingComponent {
  readonly store = inject(ProfileStore);
  private readonly api = inject(StudentApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly profile = this.store.profile;
  readonly isParsing = this.store.isParsing;
  readonly isSaving = this.store.isSaving;
  readonly isDragging = signal(false);
  readonly fileName = signal('');
  readonly error = signal<string | null>(null);
  readonly progress = signal(0);
  readonly stage = signal('');
  readonly nameError = signal(false);

  p() { return this.profile()!; }

  setDrag(e: Event, v: boolean) { e.preventDefault(); this.isDragging.set(v); }
  onDrop(e: DragEvent) {
    e.preventDefault(); this.isDragging.set(false);
    const f = e.dataTransfer?.files?.[0]; if (f) this.handle(f);
  }
  onPick(e: Event) { const f = (e.target as HTMLInputElement).files?.[0]; if (f) this.handle(f); }

  private async handle(file: File) {
    this.error.set(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      this.error.set('Only PDF files are accepted.'); return;
    }
    if (file.size > 5 * 1024 * 1024) { this.error.set('File size must not exceed 5MB.'); return; }
    this.fileName.set(file.name);
    this.store.startParsing();
    this.animate();
    try {
      const parsed = await this.api.parseResume(file);
      this.store.setParsedResume(parsed);
      this.progress.set(100);
    } catch {
      this.error.set('Failed to parse resume. Please try again.');
      this.store.reset();
    }
  }

  private animate() {
    this.progress.set(8); this.stage.set('Extracting text via pdfplumber…');
    setTimeout(() => { this.progress.set(42); this.stage.set('Calling gpt-4o-mini for structured extraction…'); }, 500);
    setTimeout(() => { this.progress.set(78); this.stage.set('Generating pgvector embedding…'); }, 1000);
  }

  reset() { this.store.reset(); this.fileName.set(''); this.error.set(null); this.progress.set(0); }
  onSkills(v: string) { this.store.updateField('skills', v.split(',').map((s) => s.trim()).filter(Boolean)); }

  async save() {
    const p = this.profile(); if (!p) return;
    if (!p.name?.trim()) { this.nameError.set(true); this.toast.show('Please fill in your name.', 'error'); return; }
    this.nameError.set(false);
    this.store.setSaving(true);
    await new Promise((r) => setTimeout(r, 700));
    this.store.markSaved();
    this.toast.show('Profile saved successfully', 'success');
    setTimeout(() => this.router.navigateByUrl('/student/jobs'), 400);
  }
}
