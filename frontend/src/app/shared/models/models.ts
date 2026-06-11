// ============================================================
// TalentBank — Shared Models (Person D)
// ============================================================

export type UserRole = 'candidate' | 'recruiter' | 'admin';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at?: string;
}

export interface Company {
  id: string;
  name: string;
  tier: 'Gold' | 'Silver' | 'Bronze';
  logo_url: string;
  about?: string;
}

export interface DbMentorSlot {
  id: string;
  mentor_id: string;
  mentor_name?: string;   // present in mock data only, not a DB column
  start_time: string;
  end_time: string;
  is_booked: boolean;
  candidate_id: string | null;
  created_at?: string;
}

export interface BoothStat {
  booth_id: string;
  company: string;
  visits: number;
}

export interface HourlyCount {
  hour: string;
  count: number;
}

export interface LiveMetrics {
  total_logins: number;
  resumes_parsed: number;
  active_sessions: number;
  mentor_bookings: number;
  top_booths: BoothStat[];
  applications_over_time: HourlyCount[];
}

export interface EventConfig {
  id: string;
  event_open: boolean;
  updated_at: string;
}

export interface BroadcastPayload {
  table: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  ts: number;
  record?: Record<string, unknown>;
}
