import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RecruiterStore } from '../recruiter.store';
import { StudentApi } from '../../student/student.api';

/** Substory 5.2 — Magic Search (natural-language → ranked candidates). */
@Component({
  selector: 'app-search',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="page">
      <header class="head anim-fade-up">
        <span class="brand-chip">AI Talent Search</span>
        <h1 class="title font-display">Describe your dream hire. We find the <span class="gradient-text">magic.</span></h1>
        <p class="sub">Semantic search over every candidate's résumé embedding — not keyword matching.</p>
      </header>

      <div class="bar glass-card anim-fade-up d-1">
        <i class="pi pi-sparkles"></i>
        <input [(ngModel)]="query" placeholder="e.g. machine learning intern who knows Python and ships fast"
               [disabled]="store.isLoading()" (keyup.enter)="search()" />
        <button class="btn-glow" [disabled]="store.isLoading() || !query.trim()" (click)="search()">
          {{ store.isLoading() ? 'Searching…' : 'Search →' }}
        </button>
      </div>

      @if (store.isLoading()) {
        <div class="grid">
          @for (s of [1,2,3,4]; track s) { <div class="glass-card skel skeleton-shimmer"></div> }
        </div>
      } @else if (store.searchResults().length) {
        <p class="count anim-fade">{{ store.resultCount() }} candidates ranked for "<em>{{ store.searchQuery() }}</em>"</p>
        <div class="grid">
          @for (c of store.searchResults(); track c.id; let i = $index) {
            <article class="glass-card cand anim-fade-up" [style.animation-delay]="i * 70 + 'ms'">
              <div class="top">
                <div class="av">{{ initials(c.name) }}</div>
                <div><h3 class="font-display">{{ c.name }}</h3>
                  <p class="meta">{{ c.university }} · Class of {{ c.graduation_year }}</p></div>
                <div class="score" [style.color]="color(c.match_score!)">{{ c.match_score }}%</div>
              </div>
              <p class="proj">{{ c.projects }}</p>
              <div class="skills">@for (sk of c.skills; track sk) { <span class="sk">{{ sk }}</span> }</div>
            </article>
          }
        </div>
      } @else if (hasSearched()) {
        <div class="glass-card empty anim-scale">
          <h2 class="font-display">No candidates <span class="gradient-text">found.</span></h2>
          <p>Try describing the role differently.</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .page { max-width: 1100px; margin: 0 auto; padding: 2.5rem 1.5rem 5rem; }
    .head { text-align: center; margin-bottom: 2rem; }
    .title { font-size: clamp(36px,5.5vw,72px); line-height: .98; margin: 1rem auto .6rem; max-width: 22ch; }
    .sub { color: var(--text-muted); max-width: 34rem; margin: 0 auto; }
    .bar { display: flex; align-items: center; gap: .75rem; padding: .6rem .6rem .6rem 1.1rem; margin-bottom: 2rem; }
    .bar i { color: var(--brand-400); }
    .bar input { flex: 1; background: none; border: none; color: var(--text); font-size: 1rem; padding: .6rem 0; }
    .bar input:focus { outline: none; }
    .count { color: var(--text-muted); font-size: .85rem; margin-bottom: 1rem; } .count em { color: #fda4af; font-style: italic; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 1rem; }
    .skel { height: 150px; }
    .cand { padding: 1.4rem; }
    .top { display: flex; align-items: center; gap: .8rem; }
    .av { width: 46px; height: 46px; border-radius: 12px; background: var(--grad-brand); color: #fff; display: flex;
      align-items: center; justify-content: center; font-weight: 800; box-shadow: var(--glow-brand); }
    .top h3 { font-size: 1.15rem; } .meta { font-size: .72rem; color: var(--text-muted); }
    .score { margin-left: auto; font-family: 'Sora', sans-serif; font-size: 1.6rem; }
    .proj { font-size: .85rem; color: #c9bcc0; margin: .9rem 0; }
    .skills { display: flex; flex-wrap: wrap; gap: .35rem; }
    .sk { font-size: .66rem; padding: .2rem .55rem; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--border); color: var(--text-muted); }
    .empty { text-align: center; padding: 4rem 1rem; } .empty h2 { font-size: clamp(28px,4vw,48px); } .empty p { color: var(--text-muted); margin-top: .5rem; }
  `],
})
export class SearchComponent {
  readonly store = inject(RecruiterStore);
  private readonly api = inject(StudentApi);
  query = '';
  readonly hasSearched = signal(false);

  async search() {
    const q = this.query.trim();
    if (!q || this.store.isLoading()) return;
    this.store.clearSearch();        // clear previous results (TC-5-2-04)
    this.store.setLoading(true);
    this.store.setQuery(q);
    this.hasSearched.set(true);
    try {
      this.store.setSearchResults(await this.api.magicSearch(q));
    } finally {
      this.store.setLoading(false);
    }
  }

  initials(name: string) { return name.split(' ').map((w) => w[0]).slice(0, 2).join(''); }
  color(s: number) { return s >= 75 ? '#22c55e' : s >= 50 ? '#f59e0b' : '#fb7185'; }
}
