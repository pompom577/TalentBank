/** Shared domain types for the Student Portal (ported from Person B). */
export interface ParsedResume {
  name: string;
  email: string;
  university: string;
  graduation_year: number;
  skills: string[];
  projects: string[];
}

export interface CandidateProfile extends ParsedResume {
  id?: string;
  headline?: string;
}

export type Industry =
  | 'Technology' | 'Finance' | 'Consulting'
  | 'Engineering' | 'Manufacturing' | 'Healthcare';

export interface JobMatch {
  id: string;
  title: string;
  company: string;
  company_logo: string;
  industry: Industry;
  location: string;
  salary_range: string;
  description: string;
  required_skills: string[];
  match_score: number; // 0..100
  posted_days_ago: number;
}

export interface MentorSlot {
  id: string;
  mentor_id: string;
  mentor_name: string;
  mentor_title: string;
  mentor_company: string;
  mentor_avatar: string;
  start_time: string;
  end_time: string;
  is_booked: boolean;
  candidate_id?: string;
}

export interface BookedSession {
  id: string;
  slot_id: string;
  mentor_name: string;
  mentor_title: string;
  mentor_company: string;
  start_time: string;
  end_time: string;
  meet_link: string;
  booked_at: string;
}
