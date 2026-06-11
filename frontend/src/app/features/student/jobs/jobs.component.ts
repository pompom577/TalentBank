import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CandidateStore } from '../candidate.store';
import { ProfileStore } from '../profile.store';
import { StudentApi } from '../student.api';
import { ToastService } from '../../../shared/toast.service';

/** Substory 2.3 — Job Feed with reactive filters + colour-coded match scores. */
@Component({
  selector: 'app-jobs',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page">
      <header class="head anim-fade-up">
        <div>
          <h1 class="title font-display">
            <span class="gradient-text">{{ store.filtered().length }}</span> jobs picked for you.
          </h1>
          <p class="sub">Ranked by AI match score — <em>cosine similarity</em> between your résumé
            and every job in the room.</p>
        </div>
        <div class="stats">
          <div class="stat glass-card"><span>Top match</span><strong class="gradient-text">{{ store.topScore() }}%</strong></div>
          <div class="stat glass-card"><span>In feed</span><strong>{{ store.jobs().length }}</strong></div>
        </div>
      </header>

      <div class="filters glass-card anim-fade-up d-1">
        <div class="chips">
          @for (ind of store.industriesAvailable(); track ind) {
            <button class="chip" [class.on]="store.industry() === ind" (click)="store.setIndustry(ind)">{{ ind }}</button>
          }
        </div>
        <div class="slider">
          <span>Min score</span>
          <input type="range" min="0" max="100" step="5" [ngModel]="store.minScore()" (ngModelChange)="store.setMinScore(+$event)" />
          <strong>{{ store.minScore() }}%</strong>
        </div>
      </div>

      @if (store.isLoading()) {
        <div class="list">
          @for (s of [1,2,3]; track s) { <div class="glass-card skel skeleton-shimmer"></div> }
        </div>
      } @else if (store.filtered().length === 0) {
        <div class="glass-card empty anim-scale">
          <h2 class="font-display">No matching jobs <span class="gradient-text">yet.</span></h2>
          <p>Loosen your filters — or check back as more employers go live.</p>
        </div>
      } @else {
        <div class="list">
          @for (job of store.filtered(); track job.id; let i = $index) {
            <article class="glass-card job anim-fade-up" [style.animation-delay]="i * 60 + 'ms'">
              <div class="rank">{{ (i + 1).toString().padStart(2, '0') }}</div>
              <div class="logo">{{ job.company_logo }}</div>
              <div class="info">
                <h3 class="font-display">{{ job.title }}</h3>
                <p class="meta">{{ job.company }} · {{ job.location }} · {{ job.industry }}</p>
                <p class="desc">{{ job.description }}</p>
                <div class="skills">
                  @for (sk of job.required_skills; track sk) {
                    <span class="sk" [class.match]="hasSkill(sk)">{{ sk }}</span>
                  }
                </div>
              </div>
              <div class="score">
                <div class="score-top"><span>Match</span><strong [style.color]="color(job.match_score)">{{ job.match_score }}%</strong></div>
                <div class="track"><div class="fill" [style.width.%]="job.match_score" [style.background]="color(job.match_score)"></div></div>
                <p class="label">{{ label(job.match_score) }}</p>
                <p class="salary">{{ job.salary_range }}</p>
                <button class="btn-glow apply" [disabled]="applied().has(job.id)" (click)="apply(job)">
                  {{ applied().has(job.id) ? '✓ Applied' : 'Apply →' }}
                </button>
              </div>
            </article>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .page { max-width: 1100px; margin: 0 auto; padding: 2.5rem 1.5rem 5rem; }
    .head { display: flex; justify-content: space-between; gap: 2rem; flex-wrap: wrap; align-items: flex-end; margin-bottom: 1.5rem; }
    .title { font-size: clamp(40px,6vw,84px); line-height: .95; }
    .sub { color: var(--text-muted); max-width: 34rem; margin-top: .75rem; } .sub em { color:#fda4af; font-style: italic; }
    .stats { display: flex; gap: .75rem; }
    .stat { padding: .9rem 1.2rem; text-align: center; min-width: 6.5rem; }
    .stat span { font-size: .7rem; text-transform: uppercase; letter-spacing: .05em; color: var(--text-muted); }
    .stat strong { display: block; font-size: 2rem; font-family: 'Sora', sans-serif; margin-top: .2rem; }
    .filters { display: flex; flex-wrap: wrap; gap: 1.25rem; align-items: center; justify-content: space-between; padding: 1.1rem 1.4rem; margin-bottom: 1.5rem; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; }
    .chip { font-size: .74rem; font-weight: 600; padding: .4rem .85rem; border-radius: 99px; cursor: pointer;
      background: var(--surface-2); border: 1px solid var(--border); color: var(--text-muted); transition: all .18s; }
    .chip:hover { color: var(--text); } .chip.on { background: var(--grad-brand); color: #fff; border-color: transparent; box-shadow: var(--glow-brand); }
    .slider { display: flex; align-items: center; gap: .6rem; font-size: .74rem; color: var(--text-muted); font-weight: 600; }
    .slider input { accent-color: var(--brand-600); width: 160px; }
    .slider strong { color: var(--text); width: 2.6rem; text-align: right; }
    .list { display: flex; flex-direction: column; gap: 1rem; }
    .skel { height: 120px; }
    .empty { text-align: center; padding: 4rem 1rem; } .empty h2 { font-size: clamp(30px,4vw,52px); } .empty p { color: var(--text-muted); margin-top: .5rem; }
    .job { display: grid; grid-template-columns: auto auto 1fr auto; gap: 1.25rem; padding: 1.4rem 1.6rem; align-items: start; }
    .rank { font-family: ui-monospace, monospace; color: var(--text-muted); font-size: .85rem; padding-top: .4rem; }
    .logo { width: 52px; height: 52px; border-radius: 12px; background: var(--grad-brand); color: #fff; display: flex;
      align-items: center; justify-content: center; font-weight: 800; box-shadow: var(--glow-brand); }
    .info h3 { font-size: 1.3rem; } .meta { font-family: ui-monospace, monospace; font-size: .72rem; color: var(--text-muted); margin: .25rem 0 .5rem; }
    .desc { font-size: .86rem; color: #c9bcc0; max-width: 36rem; }
    .skills { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .6rem; }
    .sk { font-size: .66rem; padding: .2rem .55rem; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--border); color: var(--text-muted); }
    .sk.match { background: rgba(244,63,94,.18); border-color: rgba(244,63,94,.4); color: #fecdd3; }
    .sk.match::before { content: '✓ '; font-weight: 700; }
    .score { min-width: 12rem; text-align: right; }
    .score-top { display: flex; justify-content: flex-end; align-items: baseline; gap: .5rem; }
    .score-top span { font-size: .68rem; text-transform: uppercase; letter-spacing: .05em; color: var(--text-muted); }
    .score-top strong { font-size: 1.8rem; font-family: 'Sora', sans-serif; }
    .track { height: 7px; border-radius: 99px; background: rgba(255,255,255,.08); overflow: hidden; margin: .5rem 0; }
    .fill { height: 100%; border-radius: 99px; transition: width .6s cubic-bezier(.22,1,.36,1); }
    .label { font-size: .68rem; color: var(--text-muted); } .salary { font-family: ui-monospace, monospace; font-size: .72rem; color: var(--text-muted); margin-top: .4rem; }
    .apply { margin-top: .7rem; padding: .45rem .9rem; font-size: .78rem; }
    @media (max-width: 760px) { .job { grid-template-columns: 1fr; } .score { text-align: left; } .score-top { justify-content: flex-start; } }
  `],
})
export class JobsComponent implements OnInit {
  readonly store = inject(CandidateStore);
  private readonly api = inject(StudentApi);
  private readonly profile = inject(ProfileStore);
  private readonly toast = inject(ToastService);

  readonly applied = signal<Set<string>>(new Set());

  // Representative skills so the role-switcher shortcut (which skips onboarding)
  // still shows match highlighting. A real parsed résumé always overrides these.
  private static readonly DEMO_SKILLS = ['typescript', 'angular', 'python', 'postgresql', 'docker', 'machine learning'];

  // Highlight the skills the candidate parsed from their résumé, falling back to
  // the demo set only when no profile has been uploaded yet.
  private readonly skillSet = computed(() => {
    const parsed = this.profile.profile()?.skills ?? [];
    const skills = parsed.length ? parsed : JobsComponent.DEMO_SKILLS;
    return new Set(skills.map((s) => s.toLowerCase()));
  });

  async ngOnInit() {
    if (this.store.jobs().length === 0) {
      this.store.setLoading(true);
      this.store.setJobs(await this.api.matchJobs());
      this.store.setLoading(false);
    }
  }

  apply(job: { id: string; title: string; company: string }) {
    this.applied.update((s) => new Set(s).add(job.id));
    this.toast.show(`Application sent to ${job.company} for ${job.title}`, 'success');
  }

  hasSkill(skill: string) { return this.skillSet().has(skill.toLowerCase()); }
  color(s: number) { return s >= 75 ? '#22c55e' : s >= 50 ? '#f59e0b' : '#fb7185'; }
  label(s: number) {
    if (s >= 85) return 'Exceptional alignment';
    if (s >= 70) return 'Strong fit';
    if (s >= 50) return 'Worth exploring';
    return 'Stretch opportunity';
  }
}
