// ============================================================
// OfflineFallbackService — X-6 requirement (Person D)
// Provides localStorage sync + mock JSON fallback for all stores
// ============================================================
import { Injectable, signal, effect, Signal } from '@angular/core';

type WritableSignalLike<T> = {
  set: (v: T) => void;
  (): T;
};

@Injectable({ providedIn: 'root' })
export class OfflineFallbackService {
  /** True when at least one store is running in demo/offline mode */
  readonly isOffline = signal(false);

  /**
   * Wire a signal to localStorage.
   * On each signal change the value is serialised and saved.
   * Called at store init to re-hydrate from cache if needed.
   *
   * @param key         localStorage key
   * @param src         the writable signal to watch + restore
   * @param mockPath    path inside mock_data.json to use as last-resort fallback
   */
  wire<T>(
    key: string,
    src: WritableSignalLike<T>,
    mockPath: string,
  ): void {
    // Persist on every change
    effect(() => {
      const val = src();
      if (val !== undefined && val !== null) {
        try {
          localStorage.setItem(key, JSON.stringify(val));
        } catch { /* storage full — ignore */ }
      }
    });

    // Try to restore from cache
    const cached = localStorage.getItem(key);
    if (cached) {
      try {
        src.set(JSON.parse(cached) as T);
        return;
      } catch { /* corrupted — fall through */ }
    }

    // Last resort: load from bundled mock JSON
    fetch('/assets/mock/mock_data.json')
      .then((r) => r.json())
      .then((data) => {
        const parts = mockPath.split('.');
        let value: unknown = data;
        for (const part of parts) {
          value = (value as Record<string, unknown>)[part];
        }
        if (value !== undefined) {
          src.set(value as T);
          this.isOffline.set(true);
        }
      })
      .catch(() => { /* keep empty state */ });
  }

  /**
   * Safely read a JSON value from localStorage.
   * Returns null if key is absent or parse fails.
   */
  read<T>(key: string): T | null {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try { return JSON.parse(raw) as T; }
    catch { return null; }
  }

  /** Clear all TalentBank keys from localStorage */
  clearAll(): void {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('tb_'))
      .forEach((k) => localStorage.removeItem(k));
    this.isOffline.set(false);
  }
}
