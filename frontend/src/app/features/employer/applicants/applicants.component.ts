import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { Candidate } from '../recruiter.store';
import { ToastService } from '../../../shared/toast.service';

/** Substory 6.1 + 6.2 — applicant table with colour-coded scores + detail drawer. */
@Component({
  selector: 'app-applicants',
  standalone: true,
  imports: [FormsModule, TableModule, SelectModule, DrawerModule, ButtonModule],
  template: `
    <div class="page">
      <header class="head anim-fade-up">
        <div>
          <span class="brand-chip">Booth Applicants</span>
          <h1 class="title font-display">Your <span class="gradient-text">candidates.</span></h1>
        </div>
        <p-select class="yr" [options]="years" [(ngModel)]="year" placeholder="All years"
                  [showClear]="true" optionLabel="label" optionValue="value" />
      </header>

      <div class="glass-card tablewrap anim-fade-up d-1">
        <p-table [value]="filtered()" [sortField]="'match_score'" [sortOrder]="-1" [rows]="10" [paginator]="filtered().length > 10">
          <ng-template pTemplate="header">
            <tr>
              <th pSortableColumn="name">Candidate <p-sortIcon field="name" /></th>
              <th pSortableColumn="university">University <p-sortIcon field="university" /></th>
              <th pSortableColumn="graduation_year">Year <p-sortIcon field="graduation_year" /></th>
              <th pSortableColumn="match_score" class="right">AI Match <p-sortIcon field="match_score" /></th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-c>
            <tr (click)="open(c)" class="row">
              <td><strong>{{ c.name }}</strong></td>
              <td class="muted">{{ c.university }}</td>
              <td class="muted">{{ c.graduation_year }}</td>
              <td class="right">
                <div class="bar"><div class="fill" [style.width.%]="c.match_score" [style.background]="color(c.match_score)"></div></div>
                <span class="pct" [style.color]="color(c.match_score)">{{ c.match_score }}%</span>
              </td>
            </tr>
          </ng-template>
          <ng-template pTemplate="emptymessage">
            <tr><td colspan="4" class="empty">No candidates match this filter.</td></tr>
          </ng-template>
        </p-table>
      </div>

      <p-drawer [(visible)]="drawerOpen" position="right" styleClass="cand-drawer" [style]="{ width: '420px' }">
        @if (selected(); as c) {
          <div class="detail">
            <div class="av">{{ initials(c.name) }}</div>
            <h2 class="font-display">{{ c.name }}</h2>
            <p class="meta">{{ c.university }} · Class of {{ c.graduation_year }}</p>
            <div class="scorebig" [style.color]="color(c.match_score!)">{{ c.match_score }}% <span>{{ label(c.match_score!) }}</span></div>
            <h4>Skills</h4>
            <div class="skills">@for (sk of c.skills; track sk) { <span class="sk">{{ sk }}</span> }</div>
            <h4>Projects</h4>
            <p class="proj">{{ c.projects }}</p>
            <button class="btn-glow invite" [disabled]="invited().has(c.id)" (click)="invite(c)">
              {{ invited().has(c.id) ? '✓ Invitation sent' : 'Invite to interview →' }}
            </button>
          </div>
        }
      </p-drawer>
    </div>
  `,
  styles: [`
    .page { max-width: 1000px; margin: 0 auto; padding: 2.5rem 1.5rem 5rem; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem; }
    .title { font-size: clamp(36px,5vw,68px); line-height: 1; margin-top: .8rem; }
    .yr { min-width: 11rem; }
    .tablewrap { padding: .5rem; overflow: hidden; }
    .row { cursor: pointer; } .muted { color: var(--text-muted); } .right { text-align: right; }
    .bar { display: inline-block; width: 90px; height: 7px; border-radius: 99px; background: rgba(255,255,255,.08); overflow: hidden; vertical-align: middle; margin-right: .5rem; }
    .bar .fill { height: 100%; border-radius: 99px; }
    .pct { font-family: 'Sora', sans-serif; font-weight: 700; }
    .empty { text-align: center; color: var(--text-muted); padding: 2rem; }
    .detail { padding: .5rem; }
    .av { width: 64px; height: 64px; border-radius: 16px; background: var(--grad-brand); color: #fff; display: flex;
      align-items: center; justify-content: center; font-size: 1.4rem; font-weight: 900; box-shadow: var(--glow-brand); margin-bottom: 1rem; }
    .detail h2 { font-size: 1.6rem; } .meta { color: var(--text-muted); font-size: .8rem; }
    .scorebig { font-family: 'Sora', sans-serif; font-size: 2.4rem; margin: 1rem 0; }
    .scorebig span { display: block; font-size: .8rem; font-family: 'DM Sans', sans-serif; color: var(--text-muted); }
    h4 { font-size: .72rem; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); margin: 1.2rem 0 .5rem; }
    .skills { display: flex; flex-wrap: wrap; gap: .4rem; }
    .sk { font-size: .7rem; padding: .25rem .6rem; border-radius: 7px; background: var(--surface-2); border: 1px solid var(--border); }
    .proj { color: #c9bcc0; font-size: .88rem; line-height: 1.6; }
    .invite { width: 100%; margin-top: 1.5rem; }
  `],
})
export class ApplicantsComponent {
  private readonly toast = inject(ToastService);

  readonly year = signal<number | null>(null);
  readonly drawerOpen = signal(false);
  readonly selected = signal<Candidate | null>(null);
  readonly invited = signal<Set<string>>(new Set());

  readonly years = [2024, 2025, 2026, 2027].map((y) => ({ label: `Class of ${y}`, value: y }));

  private readonly raw = signal<Candidate[]>([
    { id: '1', name: 'Jason Lim', university: 'Asia Pacific University', graduation_year: 2026, skills: ['Python', 'FastAPI', 'Machine Learning'], projects: 'Built an AI agent for local retail analytics.', match_score: 94 },
    { id: '2', name: 'Aisha Rahman', university: 'Universiti Malaya', graduation_year: 2025, skills: ['Angular', 'TypeScript', 'Tailwind CSS'], projects: 'Developed a robust frontend ecosystem for a hackathon.', match_score: 88 },
    { id: '3', name: 'Marcus Wei', university: 'Sunway University', graduation_year: 2026, skills: ['PostgreSQL', 'Supabase', 'pgvector'], projects: 'Architected a semantic search database for documents.', match_score: 72 },
    { id: '4', name: 'Sarah Chong', university: "Taylor's University", graduation_year: 2024, skills: ['Java', 'Spring Boot', 'AWS'], projects: 'Migrated a legacy monolith to scalable microservices.', match_score: 65 },
    { id: '5', name: 'Devan Raj', university: 'Multimedia University', graduation_year: 2025, skills: ['React', 'Node.js', 'MongoDB'], projects: 'Created a real-time collaborative code editor.', match_score: 45 },
  ]);

  readonly filtered = computed(() => {
    const y = this.year();
    return y ? this.raw().filter((c) => c.graduation_year === y) : this.raw();
  });

  open(c: Candidate) { this.selected.set(c); this.drawerOpen.set(true); }

  invite(c: Candidate) {
    this.invited.update((s) => new Set(s).add(c.id));
    this.toast.show(`Interview invitation sent to ${c.name}`, 'success');
  }

  initials(name: string) { return name.split(' ').map((w) => w[0]).slice(0, 2).join(''); }
  color(s: number) { return s >= 75 ? '#22c55e' : s >= 50 ? '#f59e0b' : '#fb7185'; }
  label(s: number) { return s >= 75 ? 'Strong fit' : s >= 50 ? 'Worth a look' : 'Stretch'; }
}
