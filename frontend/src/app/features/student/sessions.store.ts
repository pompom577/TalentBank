import { Injectable, computed, signal } from '@angular/core';
import { BookedSession, MentorSlot } from './student.types';

/** Mentor slots + booked sessions (Substories 3.2 / 3.3). The 1-hour
 *  cancellation rule is a computed() so the UI reacts as time passes. */
@Injectable({ providedIn: 'root' })
export class SessionsStore {
  private readonly _slots = signal<MentorSlot[]>([]);
  private readonly _sessions = signal<BookedSession[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _now = signal<number>(Date.now());

  readonly slots = this._slots.asReadonly();
  readonly sessions = this._sessions.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  readonly slotsByMentor = computed(() => {
    const grouped = new Map<string, MentorSlot[]>();
    for (const slot of this._slots()) {
      if (!grouped.has(slot.mentor_id)) grouped.set(slot.mentor_id, []);
      grouped.get(slot.mentor_id)!.push(slot);
    }
    return Array.from(grouped.entries()).map(([id, slots]) => ({
      mentor_id: id,
      mentor_name: slots[0].mentor_name,
      mentor_title: slots[0].mentor_title,
      mentor_company: slots[0].mentor_company,
      mentor_avatar: slots[0].mentor_avatar,
      slots: slots.sort(
        (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
      ),
    }));
  });

  constructor() {
    setInterval(() => this._now.set(Date.now()), 60_000);
  }

  setLoading(v: boolean) { this._isLoading.set(v); }
  setSlots(s: MentorSlot[]) { this._slots.set(s); }

  markBooked(slotId: string, session: BookedSession) {
    this._slots.set(
      this._slots().map((s) =>
        s.id === slotId ? { ...s, is_booked: true, candidate_id: 'me' } : s,
      ),
    );
    this._sessions.set([...this._sessions(), session]);
  }

  cancelSession(sessionId: string) {
    const session = this._sessions().find((s) => s.id === sessionId);
    if (!session) return;
    this._sessions.set(this._sessions().filter((s) => s.id !== sessionId));
    this._slots.set(
      this._slots().map((s) =>
        s.id === session.slot_id ? { ...s, is_booked: false, candidate_id: undefined } : s,
      ),
    );
  }

  /** True if cancel is permitted (> 1 hour before start). */
  canCancel(session: BookedSession): boolean {
    const startMs = new Date(session.start_time).getTime();
    return startMs - this._now() > 60 * 60 * 1000;
  }
}
