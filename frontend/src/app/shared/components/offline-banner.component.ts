// ============================================================
// OfflineBannerComponent — shared banner (Person D)
// Shows "Demo mode — using cached data" when offline
// Consumed by Student Portal, Employer Hub, Admin Dashboard
// ============================================================
import { Component } from '@angular/core';

import { OfflineFallbackService } from '../../core/services/offline-fallback.service';

@Component({
  selector: 'app-offline-banner',
  standalone: true,
  imports: [],
  template: `
    @if (offline.isOffline()) {
      <div class="offline-banner">
        <span class="pi pi-database"></span>
        Demo mode — using cached data
      </div>
    }
  `,
  styles: [`
    .offline-banner {
      display: flex; align-items: center; gap: .5rem;
      background: rgba(100,116,139,.12);
      border-bottom: 1px solid rgba(100,116,139,.2);
      color: #94a3b8; font-size: .8rem;
      padding: .5rem 1.5rem;
      font-family: 'DM Sans', sans-serif;
    }
  `],
})
export class OfflineBannerComponent {
  constructor(readonly offline: OfflineFallbackService) {}
}
