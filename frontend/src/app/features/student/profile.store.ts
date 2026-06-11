import { Injectable, computed, signal } from '@angular/core';
import { CandidateProfile, ParsedResume } from './student.types';

/** Signal-based profile store (Substory 1.3). Single source of truth for the
 *  resume-upload + onboarding flow. */
@Injectable({ providedIn: 'root' })
export class ProfileStore {
  private readonly _profile = signal<CandidateProfile | null>(null);
  private readonly _isParsing = signal(false);
  private readonly _isSaving = signal(false);
  private readonly _savedAt = signal<string | null>(null);

  readonly profile = this._profile.asReadonly();
  readonly isParsing = this._isParsing.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();
  readonly savedAt = this._savedAt.asReadonly();
  readonly isReady = computed(() => !!this._profile() && !!this._savedAt());

  startParsing() { this._isParsing.set(true); }

  setParsedResume(resume: ParsedResume) {
    this._profile.set({ ...resume });
    this._isParsing.set(false);
  }

  updateField<K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) {
    const current = this._profile();
    if (!current) return;
    this._profile.set({ ...current, [key]: value });
  }

  setSaving(saving: boolean) { this._isSaving.set(saving); }
  markSaved() { this._savedAt.set(new Date().toISOString()); this._isSaving.set(false); }

  reset() {
    this._profile.set(null);
    this._isParsing.set(false);
    this._isSaving.set(false);
    this._savedAt.set(null);
  }
}
