// ============================================================
// SlotsComponent — /admin/slots (Person D)
// Create, list, and delete mentor hot-seat slots
// ============================================================
import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { SupabaseService } from '../../../core/services/supabase.service';
import { DbMentorSlot } from '../../../shared/models/models';

@Component({
  selector: 'app-slots',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    ButtonModule, InputTextModule, DatePickerModule,
    TableModule, SelectModule, TagModule, ToastModule,
  ],
  providers: [MessageService],
  template: `
    <p-toast />
    <div class="slots-root">
      <div class="page-header">
        <a routerLink="/admin/dashboard" class="back-link">
          <span class="pi pi-arrow-left"></span> Dashboard
        </a>
        <h1>Mentor Hot Seat Slots</h1>
      </div>

      <!-- Create slot form -->
      <div class="form-card">
        <h2 class="form-title">Publish New Slot</h2>
        <div class="form-grid">
          <div class="form-group">
            <label>Mentor</label>
            <p-select
              [options]="mentorOptions"
              [(ngModel)]="newSlot.mentor_id"
              optionLabel="label"
              optionValue="value"
              placeholder="Select mentor"
              styleClass="w-full"
            />
          </div>
          <div class="form-group">
            <label>Start Time</label>
            <p-datepicker
              [(ngModel)]="newSlot.start_time"
              [showTime]="true"
              hourFormat="24"
              dateFormat="dd/mm/yy"
              styleClass="w-full"
              placeholder="Select start time"
            />
          </div>
          <div class="form-group">
            <label>End Time</label>
            <p-datepicker
              [(ngModel)]="newSlot.end_time"
              [showTime]="true"
              hourFormat="24"
              dateFormat="dd/mm/yy"
              styleClass="w-full"
              placeholder="Select end time"
            />
          </div>
        </div>

        @if (formError()) {
          <p class="form-error"><span class="pi pi-exclamation-circle"></span> {{ formError() }}</p>
        }

        <p-button
          label="Publish Slot"
          icon="pi pi-plus"
          [loading]="saving()"
          (onClick)="publishSlot()"
          styleClass="mt-2"
        />
      </div>

      <!-- Existing slots table -->
      <div class="table-card">
        <h2 class="form-title">All Slots</h2>
        <p-table
          [value]="slots()"
          [loading]="loading()"
          [paginator]="true"
          [rows]="10"
          styleClass="p-datatable-sm"
          emptyMessage="No slots published yet"
        >
          <ng-template pTemplate="header">
            <tr>
              <th>Mentor</th>
              <th>Start</th>
              <th>End</th>
              <th>Status</th>
              <th>Candidate</th>
              <th>Action</th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-slot>
            <tr>
              <td>{{ slot.mentor_name ?? getMentorLabel(slot.mentor_id) }}</td>
              <td>{{ slot.start_time | date:'dd MMM, HH:mm' }}</td>
              <td>{{ slot.end_time   | date:'dd MMM, HH:mm' }}</td>
              <td>
                <p-tag
                  [value]="slot.is_booked ? 'Booked' : 'Available'"
                  [severity]="slot.is_booked ? 'danger' : 'success'"
                />
              </td>
              <td>{{ slot.candidate_id ?? '—' }}</td>
              <td>
                @if (!slot.is_booked) {
                  <p-button
                    icon="pi pi-trash"
                    severity="danger"
                    [text]="true"
                    size="small"
                    (onClick)="deleteSlot(slot.id)"
                  />
                }
              </td>
            </tr>
          </ng-template>
        </p-table>
      </div>
    </div>
  `,
  styles: [`
    .slots-root {
      max-width: 960px; margin: 0 auto; padding: 1.5rem;
      font-family: 'DM Sans', sans-serif;
    }
    .page-header { margin-bottom: 1.5rem; }
    .back-link {
      display: inline-flex; align-items: center; gap: .4rem;
      font-size: .82rem; color: #64748b; text-decoration: none; margin-bottom: .5rem;
    }
    .back-link:hover { color: #fda4af; }
    h1 { font-size: 1.5rem; font-weight: 800; color: #f1f5f9; margin: 0; }

    .form-card, .table-card {
      background: rgba(255,255,255,.04);
      border: 1px solid rgba(255,255,255,.08);
      border-radius: 16px; padding: 1.5rem; margin-bottom: 1.5rem;
      color: #e2e8f0;
    }
    .form-title { font-size: 1rem; font-weight: 700; margin: 0 0 1rem; color: #f1f5f9; }
    .form-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem; margin-bottom: 1rem;
    }
    .form-group label { display: block; font-size: .8rem; color: #94a3b8; margin-bottom: .4rem; }
    .form-error {
      display: flex; align-items: center; gap: .4rem;
      color: #f87171; font-size: .82rem; margin-bottom: .75rem;
    }
  `],
})
export class SlotsComponent implements OnInit {
  slots   = signal<DbMentorSlot[]>([]);
  loading = signal(false);
  saving  = signal(false);
  formError = signal<string | null>(null);

  newSlot = {
    mentor_id:  '' as string,
    start_time: null as Date | null,
    end_time:   null as Date | null,
  };

  // TODO: replace with live mentor list from Supabase
  mentorOptions = [
    { label: 'Raj Krishnan (Shell)',  value: 'u003' },
    { label: 'Linda Tan (KPMG)',      value: 'u004' },
    { label: 'Ahmad Zaki (Maybank)',  value: 'u005' },
    { label: 'Priya Nair (Huawei)',   value: 'u006' },
  ];

  constructor(
    private supabase: SupabaseService,
    private toast: MessageService,
  ) {}

  ngOnInit(): void { this.loadSlots(); }

  async loadSlots(): Promise<void> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase.client
        .from('mentor_slots')
        .select('*')
        .order('start_time', { ascending: true });
      if (error) throw error;
      this.slots.set((data ?? []) as DbMentorSlot[]);
    } catch {
      // Offline fallback
      const mock = await fetch('/assets/mock/mock_data.json').then((r) => r.json());
      this.slots.set(mock.mentor_slots as DbMentorSlot[]);
    } finally {
      this.loading.set(false);
    }
  }

  async publishSlot(): Promise<void> {
    this.formError.set(null);

    if (!this.newSlot.mentor_id) {
      this.formError.set('Please select a mentor.'); return;
    }
    if (!this.newSlot.start_time || !this.newSlot.end_time) {
      this.formError.set('Please select both start and end times.'); return;
    }
    if (this.newSlot.end_time <= this.newSlot.start_time) {
      this.formError.set('End time must be after start time.'); return;
    }

    this.saving.set(true);
    try {
      const { error } = await this.supabase.client
        .from('mentor_slots')
        .insert({
          mentor_id:  this.newSlot.mentor_id,
          start_time: this.newSlot.start_time.toISOString(),
          end_time:   this.newSlot.end_time.toISOString(),
          is_booked:  false,
          candidate_id: null,
        });
      if (error) throw error;

      this.toast.add({ severity: 'success', summary: 'Slot published!', life: 3000 });
      this.newSlot = { mentor_id: '', start_time: null, end_time: null };
      await this.loadSlots();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to publish slot.';
      this.toast.add({ severity: 'error', summary: 'Error', detail: msg, life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }

  getMentorLabel(mentor_id: string): string {
    return this.mentorOptions.find((m) => m.value === mentor_id)?.label ?? mentor_id;
  }

  async deleteSlot(id: string): Promise<void> {
    try {
      const { error } = await this.supabase.client
        .from('mentor_slots')
        .delete()
        .eq('id', id);
      if (error) throw error;
      this.slots.update((s) => s.filter((slot) => slot.id !== id));
      this.toast.add({ severity: 'success', summary: 'Slot removed', life: 3000 });
    } catch {
      this.toast.add({ severity: 'error', summary: 'Could not delete slot', life: 3000 });
    }
  }
}
