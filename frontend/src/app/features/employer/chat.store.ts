import { Injectable, signal, computed } from '@angular/core';

export interface ChatMessage {
  id: string;
  sender_id: string;
  role: 'candidate' | 'recruiter';
  message: string;
  created_at: Date;
}

/** Live chat store (Substory 4.3). Seeds demo history; simulates a realtime
 *  reply (stands in for Supabase Realtime broadcast). */
@Injectable({ providedIn: 'root' })
export class ChatStore {
  private _messages = signal<ChatMessage[]>([]);
  public messages = computed(() => this._messages());

  constructor() {
    this._messages.set([
      { id: '1', sender_id: 'c1', role: 'candidate', message: 'Hi! I saw the Frontend Angular role and would love to learn more.', created_at: new Date(Date.now() - 120000) },
      { id: '2', sender_id: 'r1', role: 'recruiter', message: 'Hello! Thanks for dropping by our booth. I just reviewed your AI Match Score — it is exceptional.', created_at: new Date(Date.now() - 60000) },
    ]);
  }

  sendMessage(text: string) {
    if (!text.trim()) return;
    this._messages.update((msgs) => [...msgs, {
      id: Math.random().toString(36).substring(2, 9),
      sender_id: 'r1', role: 'recruiter', message: text, created_at: new Date(),
    }]);
    setTimeout(() => {
      this._messages.update((msgs) => [...msgs, {
        id: Math.random().toString(36).substring(2, 9),
        sender_id: 'c1', role: 'candidate',
        message: 'That is great to hear! What does the technical interview process look like?',
        created_at: new Date(),
      }]);
    }, 2000);
  }
}
