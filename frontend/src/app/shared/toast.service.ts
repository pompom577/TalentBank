import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

/** Lightweight signal-based toaster rendered by AppComponent. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _toasts = signal<ToastMessage[]>([]);
  readonly toasts = this._toasts.asReadonly();
  private nextId = 1;

  show(text: string, tone: ToastMessage['tone'] = 'success') {
    const id = this.nextId++;
    this._toasts.set([...this._toasts(), { id, text, tone }]);
    setTimeout(() => this.dismiss(id), 3200);
  }

  dismiss(id: number) {
    this._toasts.set(this._toasts().filter((t) => t.id !== id));
  }
}
