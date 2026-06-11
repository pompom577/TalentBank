// ============================================================
// CompaniesComponent — /admin/companies (Person D)
// Add / edit / remove companies, assign booth tier
// ============================================================
import { Component, OnInit, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TextareaModule } from 'primeng/textarea';
import { MessageService, ConfirmationService } from 'primeng/api';
import { SupabaseService } from '../../../core/services/supabase.service';
import { Company } from '../../../shared/models/models';

type Tier = 'Gold' | 'Silver' | 'Bronze';

@Component({
  selector: 'app-companies',
  standalone: true,
  imports: [
    FormsModule,
    RouterModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    ToastModule,
    ToggleSwitchModule,
    DialogModule,
    ConfirmDialogModule,
    TextareaModule
],
  providers: [MessageService, ConfirmationService],
  template: `
    <p-toast />
    <p-confirmDialog
      [style]="{ width: '380px' }"
      acceptButtonStyleClass="p-button-danger p-button-sm"
      rejectButtonStyleClass="p-button-secondary p-button-sm p-button-outlined"
    />

    <!-- ── Edit Dialog ── -->
    <p-dialog
      header="Edit Company"
      [(visible)]="editVisible"
      [modal]="true"
      [style]="{ width: '480px' }"
      [draggable]="false"
      [resizable]="false"
    >
      <div class="dialog-body">
        <div class="form-group">
          <label>Company Name <span class="req">*</span></label>
          <input pInputText [(ngModel)]="editCompany.name" placeholder="e.g. Shell Malaysia" class="w-full" />
        </div>
        <div class="form-group">
          <label>Booth Tier</label>
          <p-select
            [options]="tierOptions"
            [(ngModel)]="editCompany.tier"
            styleClass="w-full"
          />
        </div>
        <div class="form-group">
          <label>About</label>
          <textarea
            pTextarea
            [(ngModel)]="editCompany.about"
            placeholder="Short company description…"
            rows="3"
            class="w-full"
          ></textarea>
        </div>
      </div>
      <ng-template pTemplate="footer">
        <p-button label="Cancel" severity="secondary" [outlined]="true" size="small" (onClick)="editVisible = false" />
        <p-button label="Save Changes" icon="pi pi-check" size="small" [loading]="saving()" (onClick)="saveEdit()" />
      </ng-template>
    </p-dialog>

    <div class="companies-root">
      <!-- Header -->
      <div class="page-header">
        <a routerLink="/admin/dashboard" class="back-link">
          <span class="pi pi-arrow-left"></span> Dashboard
        </a>
        <div class="header-row">
          <div>
            <h1>Companies & Booths</h1>
            <p class="subtitle">{{ companies().length }} companies registered</p>
          </div>
        </div>
      </div>

      <!-- Event open/close toggle -->
      <div class="event-toggle-card" [class.open]="eventOpen()">
        <div class="toggle-left">
          <span class="status-dot" [class.active]="eventOpen()"></span>
          <div>
            <div class="toggle-title">Event Status</div>
            <div class="toggle-sub">
              {{ eventOpen() ? 'Event is OPEN — candidates can log in' : 'Event is CLOSED — new logins are blocked' }}
            </div>
          </div>
        </div>
        <p-toggleswitch [(ngModel)]="eventOpenValue" (onChange)="toggleEvent($event.checked)" />
      </div>

      <!-- Add company form -->
      <div class="form-card">
        <div class="form-card-header">
          <span class="pi pi-plus-circle form-icon"></span>
          <h2 class="form-title">Add New Company</h2>
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label>Company Name <span class="req">*</span></label>
            <input
              pInputText
              [(ngModel)]="newCompany.name"
              placeholder="e.g. Shell Malaysia"
              class="w-full"
              (keyup.enter)="addCompany()"
            />
          </div>
          <div class="form-group">
            <label>Booth Tier</label>
            <p-select
              [options]="tierOptions"
              [(ngModel)]="newCompany.tier"
              styleClass="w-full"
            />
          </div>
          <div class="form-group">
            <label>About</label>
            <input pInputText [(ngModel)]="newCompany.about" placeholder="Short description" class="w-full" />
          </div>
        </div>
        <p-button
          label="Add Company"
          icon="pi pi-plus"
          [loading]="saving()"
          (onClick)="addCompany()"
        />
      </div>

      <!-- Companies table -->
      <div class="table-card">
        <div class="table-toolbar">
          <div class="toolbar-left">
            <span class="pi pi-building" style="color:#64748b"></span>
            <span class="table-title">All Companies</span>
          </div>
          <div class="search-wrap">
            <span class="pi pi-search search-icon"></span>
            <input
              pInputText
              [(ngModel)]="filterText"
              placeholder="Search companies…"
              class="search-input"
            />
          </div>
        </div>

        <p-table
          [value]="filteredCompanies()"
          [loading]="loading()"
          [paginator]="true"
          [rows]="8"
          styleClass="p-datatable-sm"
          emptyMessage="No companies found"
        >
          <ng-template pTemplate="header">
            <tr>
              <th>Company</th>
              <th>About</th>
              <th style="width:110px">Tier</th>
              <th style="width:110px;text-align:center">Actions</th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-company>
            <tr>
              <td>
                <div class="company-name-cell">
                  <div class="company-avatar">{{ company.name.charAt(0) }}</div>
                  <strong>{{ company.name }}</strong>
                </div>
              </td>
              <td class="about-cell">{{ company.about || '—' }}</td>
              <td>
                <p-tag
                  [value]="company.tier"
                  [severity]="tierSeverity(company.tier)"
                />
              </td>
              <td>
                <div class="action-btns">
                  <p-button
                    icon="pi pi-pencil"
                    severity="info"
                    [text]="true"
                    size="small"
                    pTooltip="Edit"
                    tooltipPosition="top"
                    (onClick)="openEdit(company)"
                  />
                  <p-button
                    icon="pi pi-trash"
                    severity="danger"
                    [text]="true"
                    size="small"
                    pTooltip="Remove"
                    tooltipPosition="top"
                    (onClick)="confirmRemove(company)"
                  />
                </div>
              </td>
            </tr>
          </ng-template>
          <ng-template pTemplate="emptymessage">
            <tr>
              <td colspan="4" class="empty-state">
                <span class="pi pi-building" style="font-size:2rem;color:#334155"></span>
                <p>No companies yet. Add one above.</p>
              </td>
            </tr>
          </ng-template>
        </p-table>
      </div>
    </div>
  `,
  styles: [`
    .companies-root {
      max-width: 1000px; margin: 0 auto; padding: 1.5rem;
      font-family: 'DM Sans', sans-serif;
    }

    /* ── Header ── */
    .page-header { margin-bottom: 1.5rem; }
    .back-link {
      display: inline-flex; align-items: center; gap: .4rem;
      font-size: .82rem; color: #64748b; text-decoration: none; margin-bottom: .5rem;
    }
    .back-link:hover { color: #fda4af; }
    .header-row { display: flex; align-items: flex-start; justify-content: space-between; }
    h1 { font-size: 1.5rem; font-weight: 800; color: #f1f5f9; margin: 0; }
    .subtitle { font-size: .8rem; color: #64748b; margin: .2rem 0 0; }

    /* ── Event toggle ── */
    .event-toggle-card {
      display: flex; align-items: center; justify-content: space-between;
      background: rgba(239,68,68,.06); border: 1px solid rgba(239,68,68,.2);
      border-radius: 16px; padding: 1.1rem 1.5rem; margin-bottom: 1.5rem;
      transition: all .3s;
    }
    .event-toggle-card.open {
      background: rgba(34,197,94,.06); border-color: rgba(34,197,94,.2);
    }
    .toggle-left { display: flex; align-items: center; gap: .75rem; }
    .status-dot {
      width: 10px; height: 10px; border-radius: 50%;
      background: #ef4444; flex-shrink: 0; transition: background .3s;
    }
    .status-dot.active { background: #22c55e; animation: pulse 2s infinite; }
    .toggle-title { font-weight: 700; color: #f1f5f9; font-size: .9rem; }
    .toggle-sub { font-size: .78rem; color: #64748b; margin-top: .15rem; }

    /* ── Form card ── */
    .form-card {
      background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
      border-radius: 16px; padding: 1.5rem; margin-bottom: 1.5rem; color: #e2e8f0;
    }
    .form-card-header {
      display: flex; align-items: center; gap: .5rem; margin-bottom: 1rem;
    }
    .form-icon { color: #e11d48; font-size: 1rem; }
    .form-title { font-size: 1rem; font-weight: 700; margin: 0; color: #f1f5f9; }
    .form-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem; margin-bottom: 1rem;
    }
    .form-group { display: flex; flex-direction: column; gap: .35rem; }
    .form-group label { font-size: .78rem; color: #94a3b8; font-weight: 500; }
    .req { color: #f87171; }

    /* ── Table card ── */
    .table-card {
      background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
      border-radius: 16px; padding: 1.5rem; color: #e2e8f0;
    }
    .table-toolbar {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 1rem; gap: 1rem;
    }
    .toolbar-left { display: flex; align-items: center; gap: .5rem; }
    .table-title { font-weight: 700; font-size: .95rem; color: #f1f5f9; }
    .search-wrap { position: relative; }
    .search-icon {
      position: absolute; left: .75rem; top: 50%; transform: translateY(-50%);
      color: #475569; font-size: .8rem; pointer-events: none;
    }
    .search-input {
      padding-left: 2rem !important;
      min-width: 220px;
      background: rgba(255,255,255,.06) !important;
      border-color: rgba(255,255,255,.1) !important;
      color: #f1f5f9 !important;
      border-radius: 8px !important;
      font-size: .82rem !important;
    }

    /* ── Table rows ── */
    .company-name-cell {
      display: flex; align-items: center; gap: .75rem;
    }
    .company-avatar {
      width: 32px; height: 32px; border-radius: 8px; flex-shrink: 0;
      background: linear-gradient(135deg, #e11d48, #f43f5e);
      display: flex; align-items: center; justify-content: center;
      font-weight: 800; font-size: .8rem; color: #fff;
    }
    .about-cell {
      font-size: .82rem; color: #94a3b8;
      max-width: 300px; white-space: nowrap;
      overflow: hidden; text-overflow: ellipsis;
    }
    .action-btns {
      display: flex; align-items: center; justify-content: center; gap: .25rem;
    }

    /* ── Empty state ── */
    .empty-state {
      text-align: center; padding: 2.5rem !important;
      display: flex; flex-direction: column; align-items: center; gap: .5rem;
      color: #475569;
    }

    /* ── Dialog ── */
    .dialog-body { display: flex; flex-direction: column; gap: 1rem; padding: .5rem 0; }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: .4; }
    }
  `],
})
export class CompaniesComponent implements OnInit {
  companies      = signal<Company[]>([]);
  loading        = signal(false);
  saving         = signal(false);
  eventOpen      = signal(false);
  eventOpenValue = false;
  filterText     = '';

  // Add form
  newCompany: { name: string; tier: Tier; about: string } = {
    name: '', tier: 'Silver', about: '',
  };

  // Edit dialog
  editVisible  = false;
  editCompany: { id: string; name: string; tier: Tier; about: string } = {
    id: '', name: '', tier: 'Silver', about: '',
  };

  tierOptions: Tier[] = ['Gold', 'Silver', 'Bronze'];

  filteredCompanies(): Company[] {
    const q = this.filterText.toLowerCase();
    if (!q) return this.companies();
    return this.companies().filter(
      (c) => c.name.toLowerCase().includes(q) || (c.about ?? '').toLowerCase().includes(q)
    );
  }

  constructor(
    private supabase: SupabaseService,
    private toast: MessageService,
    private confirm: ConfirmationService,
  ) {}

  ngOnInit(): void {
    this.loadCompanies();
    this.loadEventConfig();
  }

  // ── Load ─────────────────────────────────────────────────
  async loadCompanies(): Promise<void> {
    this.loading.set(true);
    try {
      const { data, error } = await this.supabase.client
        .from('companies').select('*').order('name');
      if (error) throw error;
      this.companies.set((data ?? []) as Company[]);
    } catch {
      const mock = await fetch('/assets/mock/mock_data.json').then((r) => r.json());
      this.companies.set(mock.companies as Company[]);
    } finally {
      this.loading.set(false);
    }
  }

  async loadEventConfig(): Promise<void> {
    try {
      const { data } = await this.supabase.client
        .from('event_config').select('event_open').single();
      const open = data?.event_open ?? false;
      this.eventOpen.set(open);
      this.eventOpenValue = open;
    } catch { /* offline */ }
  }

  // ── Event toggle ─────────────────────────────────────────
  async toggleEvent(open: boolean): Promise<void> {
    this.eventOpen.set(open);
    try {
      await this.supabase.client
        .from('event_config')
        .update({ event_open: open, updated_at: new Date().toISOString() })
        .neq('id', '');
      this.toast.add({
        severity: open ? 'success' : 'warn',
        summary: open ? '🟢 Event is now OPEN' : '🔴 Event is now CLOSED',
        life: 3000,
      });
    } catch {
      this.toast.add({ severity: 'error', summary: 'Failed to update event status', life: 3000 });
    }
  }

  // ── Add ──────────────────────────────────────────────────
  async addCompany(): Promise<void> {
    if (!this.newCompany.name.trim()) {
      this.toast.add({ severity: 'warn', summary: 'Company name is required', life: 3000 });
      return;
    }
    this.saving.set(true);
    try {
      const { data, error } = await this.supabase.client
        .from('companies')
        .insert({
          name:     this.newCompany.name.trim(),
          tier:     this.newCompany.tier,
          about:    this.newCompany.about.trim() || null,
          logo_url: '',
        })
        .select()
        .single();
      if (error) throw error;
      this.companies.update((c) => [...c, data as Company].sort((a, b) => a.name.localeCompare(b.name)));
      this.newCompany = { name: '', tier: 'Silver', about: '' };
      this.toast.add({ severity: 'success', summary: 'Company added!', life: 3000 });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to add company.';
      this.toast.add({ severity: 'error', detail: msg, life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }

  // ── Edit ─────────────────────────────────────────────────
  openEdit(company: Company): void {
    this.editCompany = {
      id:    company.id,
      name:  company.name,
      tier:  company.tier as Tier,
      about: company.about ?? '',
    };
    this.editVisible = true;
  }

  async saveEdit(): Promise<void> {
    if (!this.editCompany.name.trim()) {
      this.toast.add({ severity: 'warn', summary: 'Company name is required', life: 3000 });
      return;
    }
    this.saving.set(true);
    try {
      const { error } = await this.supabase.client
        .from('companies')
        .update({
          name:  this.editCompany.name.trim(),
          tier:  this.editCompany.tier,
          about: this.editCompany.about.trim() || null,
        })
        .eq('id', this.editCompany.id);
      if (error) throw error;
      this.companies.update((list) =>
        list.map((c) =>
          c.id === this.editCompany.id
            ? { ...c, name: this.editCompany.name, tier: this.editCompany.tier, about: this.editCompany.about }
            : c
        )
      );
      this.editVisible = false;
      this.toast.add({ severity: 'success', summary: 'Company updated!', life: 3000 });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Update failed.';
      this.toast.add({ severity: 'error', detail: msg, life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }

  // ── Remove ───────────────────────────────────────────────
  confirmRemove(company: Company): void {
    this.confirm.confirm({
      message: `Remove <strong>${company.name}</strong>? This cannot be undone.`,
      header: 'Confirm Removal',
      icon: 'pi pi-exclamation-triangle',
      accept: () => this.removeCompany(company.id),
    });
  }

  async removeCompany(id: string): Promise<void> {
    try {
      const { error } = await this.supabase.client.from('companies').delete().eq('id', id);
      if (error) throw error;
      this.companies.update((c) => c.filter((co) => co.id !== id));
      this.toast.add({ severity: 'success', summary: 'Company removed', life: 3000 });
    } catch {
      this.toast.add({ severity: 'error', summary: 'Could not remove company', life: 3000 });
    }
  }

  // ── Helpers ──────────────────────────────────────────────
  tierSeverity(tier: string): 'warn' | 'info' | 'secondary' {
    return tier === 'Gold' ? 'warn' : tier === 'Silver' ? 'info' : 'secondary';
  }
}
