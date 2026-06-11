// ============================================================
// AdminStore — Signal service for Admin Dashboard (Person D)
// Manages live metrics, Realtime WebSocket, and offline fallback
// ============================================================
import { Injectable, computed, effect, signal } from '@angular/core';
import { SupabaseService } from '../services/supabase.service';
import { LiveMetrics, BroadcastPayload, BoothStat, HourlyCount } from '../../shared/models/models';

const METRICS_KEY = 'tb_admin_metrics';

@Injectable({ providedIn: 'root' })
export class AdminStore {
  // ── Private source signals ────────────────────────────────
  private readonly _metrics        = signal<LiveMetrics>(this.emptyMetrics());
  private readonly _wsConnected    = signal<boolean>(true);
  private readonly _isOfflineMode  = signal<boolean>(false);
  private readonly _isLoading      = signal<boolean>(true);

  // ── Public read-only signals ──────────────────────────────
  readonly metrics       = this._metrics.asReadonly();
  readonly wsConnected   = this._wsConnected.asReadonly();
  readonly isOfflineMode = this._isOfflineMode.asReadonly();
  readonly isLoading     = this._isLoading.asReadonly();

  // ── Computed derivations ──────────────────────────────────
  readonly totalLogins    = computed(() => this._metrics().total_logins);
  readonly resumesParsed  = computed(() => this._metrics().resumes_parsed);
  readonly activeSessions = computed(() => this._metrics().active_sessions);
  readonly mentorBookings = computed(() => this._metrics().mentor_bookings);
  readonly topBooths      = computed(() => this._metrics().top_booths);
  readonly chartData      = computed(() => this._metrics().applications_over_time);

  private channel: ReturnType<typeof this.supabase.client.channel> | null = null;

  constructor(private supabase: SupabaseService) {
    // Persist metrics to localStorage on every signal change
    effect(() => {
      const m = this._metrics();
      localStorage.setItem(METRICS_KEY, JSON.stringify(m));
    });

    this.init();
  }

  // ── Init ─────────────────────────────────────────────────
  async init(): Promise<void> {
    this._isLoading.set(true);
    try {
      await this.fetchInitialMetrics();
      this.subscribeRealtime();
    } catch {
      this.loadFromCache();
      this._isOfflineMode.set(true);
    } finally {
      this._isLoading.set(false);
    }
  }

  // ── Fetch initial metrics via RPC ─────────────────────────
  private async fetchInitialMetrics(): Promise<void> {
    const { data, error } = await this.supabase.client.rpc('get_live_metrics');
    if (error) throw error;
    if (data) this._metrics.set(data as LiveMetrics);
  }

  // ── Supabase Realtime subscription ───────────────────────
  private subscribeRealtime(): void {
    this.channel = this.supabase.client
      .channel('admin:metrics')
      .on('broadcast', { event: '*' }, (payload) => {
        this.handleBroadcast(payload['payload'] as BroadcastPayload);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          this._wsConnected.set(true);
          this._isOfflineMode.set(false);
        }
        if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          this._wsConnected.set(false);
          this._isOfflineMode.set(true);
        }
      });
  }

  // ── Handle incoming broadcast events ─────────────────────
  private handleBroadcast(payload: BroadcastPayload): void {
    const current = this._metrics();

    switch (payload.table) {
      case 'candidates':
        if (payload.action === 'INSERT') {
          this._metrics.set({
            ...current,
            total_logins:   current.total_logins + 1,
            resumes_parsed: current.resumes_parsed + 1,
            active_sessions: current.active_sessions + 1,
            applications_over_time: this.incrementCurrentHour(current.applications_over_time),
          });
        }
        break;

      case 'booth_visits':
        if (payload.action === 'INSERT') {
          const record = payload.record as { booth_id?: string; company?: string } | undefined;
          const boothId = record?.['booth_id'] as string | undefined;
          this._metrics.set({
            ...current,
            top_booths: this.incrementBooth(current.top_booths, boothId),
          });
        }
        break;

      case 'chat_messages':
        if (payload.action === 'INSERT') {
          this._metrics.set({
            ...current,
            active_sessions: current.active_sessions + 1,
          });
        }
        break;

      case 'mentor_slots':
        if (payload.action === 'UPDATE') {
          const record = payload.record as { is_booked?: boolean } | undefined;
          if (record?.['is_booked']) {
            this._metrics.set({
              ...current,
              mentor_bookings: current.mentor_bookings + 1,
            });
          }
        }
        break;
    }
  }

  // ── Helpers ───────────────────────────────────────────────
  private incrementCurrentHour(data: HourlyCount[]): HourlyCount[] {
    const now = new Date();
    const label = `${String(now.getHours()).padStart(2, '0')}:00`;
    const exists = data.find((d) => d.hour === label);
    if (exists) {
      return data.map((d) => d.hour === label ? { ...d, count: d.count + 1 } : d);
    }
    return [...data, { hour: label, count: 1 }];
  }

  private incrementBooth(booths: BoothStat[], boothId?: string): BoothStat[] {
    if (!boothId) return booths;
    const exists = booths.find((b) => b.booth_id === boothId);
    if (exists) {
      return booths
        .map((b) => b.booth_id === boothId ? { ...b, visits: b.visits + 1 } : b)
        .sort((a, b) => b.visits - a.visits);
    }
    return booths;
  }

  // ── Reconnect on WebSocket drop ───────────────────────────
  reconnect(): void {
    if (this.channel) {
      this.supabase.client.removeChannel(this.channel);
    }
    this.subscribeRealtime();
  }

  // ── Offline fallback ──────────────────────────────────────
  private loadFromCache(): void {
    const cached = localStorage.getItem(METRICS_KEY);
    if (cached) {
      try {
        this._metrics.set(JSON.parse(cached) as LiveMetrics);
        return;
      } catch { /* fall through */ }
    }
    // Load bundled mock JSON
    fetch('/assets/mock/mock_data.json')
      .then((r) => r.json())
      .then((data) => this._metrics.set(data.metrics as LiveMetrics))
      .catch(() => { /* keep empty metrics */ });
  }

  private emptyMetrics(): LiveMetrics {
    return {
      total_logins: 0,
      resumes_parsed: 0,
      active_sessions: 0,
      mentor_bookings: 0,
      top_booths: [],
      applications_over_time: [],
    };
  }
}
