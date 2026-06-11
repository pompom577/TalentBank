import { Injectable, computed, signal } from '@angular/core';
import { Industry, JobMatch } from './student.types';

/** Job Feed store (Substory 2.3). Filtering via computed() over signals. */
@Injectable({ providedIn: 'root' })
export class CandidateStore {
  private readonly _jobs = signal<JobMatch[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _industry = signal<Industry | 'All'>('All');
  private readonly _minScore = signal<number>(0);

  readonly jobs = this._jobs.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly industry = this._industry.asReadonly();
  readonly minScore = this._minScore.asReadonly();

  readonly filtered = computed<JobMatch[]>(() => {
    const industry = this._industry();
    const minScore = this._minScore();
    return this._jobs()
      .filter((j) => (industry === 'All' ? true : j.industry === industry))
      .filter((j) => j.match_score >= minScore)
      .sort((a, b) => b.match_score - a.match_score);
  });

  readonly industriesAvailable = computed<(Industry | 'All')[]>(() => {
    const set = new Set<Industry>();
    this._jobs().forEach((j) => set.add(j.industry));
    return ['All', ...Array.from(set)];
  });

  readonly topScore = computed(() =>
    this._jobs().reduce((m, j) => Math.max(m, j.match_score), 0),
  );

  setLoading(v: boolean) { this._isLoading.set(v); }
  setJobs(jobs: JobMatch[]) { this._jobs.set(jobs); }
  setIndustry(v: Industry | 'All') { this._industry.set(v); }
  setMinScore(v: number) { this._minScore.set(v); }
}
