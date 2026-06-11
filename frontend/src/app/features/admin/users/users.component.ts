// ============================================================
// UsersComponent — /admin/users (Person D)
// List all users, change roles via Supabase Admin API
// ============================================================
import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { SupabaseService } from '../../../core/services/supabase.service';
import { AppUser, UserRole } from '../../../shared/models/models';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    ButtonModule, TableModule, SelectModule,
    TagModule, ToastModule, InputTextModule,
  ],
  providers: [MessageService],
  template: `
    <p-toast />
    <div class="users-root">
      <div class="page-header">
        <a routerLink="/admin/dashboard" class="back-link">
          <span class="pi pi-arrow-left"></span> Dashboard
        </a>
        <h1>User Management</h1>
      </div>

      <div class="table-card">
        <!-- Search filter -->
        <div class="table-toolbar">
          <input
            pInputText
            [(ngModel)]="filterText"
            placeholder="Search by name or email…"
            class="filter-input"
          />
          <span class="user-count">{{ filteredUsers().length }} users</span>
        </div>

        <p-table
          [value]="filteredUsers()"
          [loading]="loading()"
          [paginator]="true" [rows]="15"
          styleClass="p-datatable-sm"
          emptyMessage="No users found"
        >
          <ng-template pTemplate="header">
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Joined</th>
              <th>Change Role</th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-user>
            <tr>
              <td><strong>{{ user.name }}</strong></td>
              <td class="email-cell">{{ user.email }}</td>
              <td>
                <p-tag
                  [value]="user.role"
                  [severity]="roleSeverity(user.role)"
                />
              </td>
              <td>{{ user.created_at | date:'dd MMM yyyy' }}</td>
              <td>
                <div class="role-change-row">
                  <p-select
                    [options]="roleOptions"
                    [(ngModel)]="user.role"
                    styleClass="role-dropdown"
                    [style]="{'min-width':'130px'}"
                  />
                  <p-button
                    label="Save"
                    size="small"
                    [loading]="savingUser() === user.id"
                    (onClick)="updateRole(user)"
                  />
                </div>
              </td>
            </tr>
          </ng-template>
        </p-table>
      </div>
    </div>
  `,
  styles: [`
    .users-root {
      max-width: 1100px; margin: 0 auto; padding: 1.5rem;
      font-family: 'DM Sans', sans-serif;
    }
    .page-header { margin-bottom: 1.5rem; }
    .back-link {
      display: inline-flex; align-items: center; gap: .4rem;
      font-size: .82rem; color: #64748b; text-decoration: none; margin-bottom: .5rem;
    }
    .back-link:hover { color: #fda4af; }
    h1 { font-size: 1.5rem; font-weight: 800; color: #f1f5f9; margin: 0; }

    .table-card {
      background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
      border-radius: 16px; padding: 1.5rem; color: #e2e8f0;
    }
    .table-toolbar {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 1rem; gap: 1rem;
    }
    .filter-input { min-width: 280px; }
    .user-count { font-size: .82rem; color: #64748b; }
    .email-cell { font-size: .82rem; color: #94a3b8; }
    .role-change-row { display: flex; align-items: center; gap: .5rem; }
  `],
})
export class UsersComponent implements OnInit {
  users       = signal<AppUser[]>([]);
  loading     = signal(false);
  savingUser  = signal<string | null>(null);
  filterText  = '';

  roleOptions: UserRole[] = ['candidate', 'recruiter', 'admin'];

  filteredUsers(): AppUser[] {
    const q = this.filterText.toLowerCase();
    return this.users().filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }

  constructor(
    private supabase: SupabaseService,
    private toast: MessageService,
  ) {}

  ngOnInit(): void { this.loadUsers(); }

  async loadUsers(): Promise<void> {
    this.loading.set(true);
    try {
      // Note: listUsers requires service_role key — only works server-side.
      // In the hackathon demo we read from a `profiles` table if it exists,
      // else fall back to mock data.
      const { data, error } = await this.supabase.client
        .from('profiles')
        .select('id, email, name:full_name, role, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      this.users.set((data ?? []) as AppUser[]);
    } catch {
      const mock = await fetch('/assets/mock/mock_data.json').then((r) => r.json());
      this.users.set(mock.users as AppUser[]);
    } finally {
      this.loading.set(false);
    }
  }

  async updateRole(user: AppUser): Promise<void> {
    this.savingUser.set(user.id);
    try {
      // Update user metadata via Supabase admin API (requires service_role)
      // In production, call a secure Edge Function. For demo, update profiles table.
      const { error } = await this.supabase.client
        .from('profiles')
        .update({ role: user.role })
        .eq('id', user.id);
      if (error) throw error;
      this.toast.add({
        severity: 'success',
        summary: `${user.name} is now a ${user.role}`,
        life: 3000,
      });
    } catch {
      this.toast.add({ severity: 'error', summary: 'Role update failed', life: 3000 });
    } finally {
      this.savingUser.set(null);
    }
  }

  roleSeverity(role: UserRole): 'danger' | 'warn' | 'info' {
    return role === 'admin' ? 'danger' : role === 'recruiter' ? 'warn' : 'info';
  }
}
