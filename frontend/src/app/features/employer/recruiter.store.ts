import { Injectable, signal, computed, effect } from '@angular/core';

export interface Candidate {
  id: string;
  name: string;
  university: string;
  graduation_year: number;
  skills: string[];
  projects: string;
  match_score?: number;
}

/** Magic Search results store (Substory 5.2). Caches to localStorage for the
 *  offline fallback. */
@Injectable({ providedIn: 'root' })
export class RecruiterStore {
  private _searchResults = signal<Candidate[]>([]);
  private _isLoading = signal<boolean>(false);
  private _searchQuery = signal<string>('');

  public searchResults = computed(() => this._searchResults());
  public isLoading = computed(() => this._isLoading());
  public searchQuery = computed(() => this._searchQuery());
  public resultCount = computed(() => this._searchResults().length);

  constructor() {
    effect(() => {
      localStorage.setItem('tb_recruiter_search', JSON.stringify(this._searchResults()));
    });
  }

  setLoading(status: boolean) { this._isLoading.set(status); }
  setQuery(query: string) { this._searchQuery.set(query); }
  setSearchResults(results: Candidate[]) { this._searchResults.set(results); }
  clearSearch() { this._searchResults.set([]); this._searchQuery.set(''); }

  loadFromCache() {
    const cached = localStorage.getItem('tb_recruiter_search');
    if (cached) this._searchResults.set(JSON.parse(cached));
  }
}
