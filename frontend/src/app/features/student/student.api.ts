import { Injectable, inject } from '@angular/core';
import { BookedSession, JobMatch, MentorSlot, ParsedResume } from './student.types';
import { Candidate } from '../employer/recruiter.store';
import { environment } from '../../../environments/environment';
import { SupabaseService } from '../../core/services/supabase.service';

/** FastAPI base URL (Person A). */
const API_BASE = environment.fastApiBaseUrl ?? 'http://localhost:8000';

/**
 * API service. `parseResume` and `magicSearch` call Person A's live FastAPI
 * service and fall back to mock data when it's unreachable (offline/demo mode).
 * Mentor-slot + job-match operations are Supabase ops with no HTTP endpoint
 * yet, so they remain mocked.
 */
@Injectable({ providedIn: 'root' })
export class StudentApi {
  private supabase = inject(SupabaseService);

  /** Bearer token for FastAPI calls — the backend rejects unauthenticated requests. */
  private async authHeaders(): Promise<Record<string, string>> {
    const { data } = await this.supabase.client.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  /** POST /api/parse-resume — live, with mock fallback. */
  async parseResume(file: File): Promise<ParsedResume> {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${API_BASE}/api/parse-resume`, {
        method: 'POST', body: form, headers: await this.authHeaders(),
      });
      if (!res.ok) throw new Error(`parse-resume ${res.status}`);
      const d = await res.json();
      return {
        name: d.name ?? '', email: d.email ?? '', university: d.university ?? '',
        graduation_year: d.graduation_year ?? new Date().getFullYear(),
        skills: d.skills ?? [], projects: d.projects ?? [],
      };
    } catch {
      return this.mockParseResume(file);
    }
  }

  /** POST /api/magic-search — live, mapped onto rich mock detail for display. */
  async magicSearch(query: string): Promise<Candidate[]> {
    try {
      const res = await fetch(`${API_BASE}/api/magic-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await this.authHeaders()) },
        body: JSON.stringify({ query }),
      });
      if (!res.ok) throw new Error(`magic-search ${res.status}`);
      const data = await res.json();
      const results: any[] = data.results ?? [];
      if (results.length) {
        // Enrich sparse offline results with mock detail where ids line up.
        return results.map((r, i) => {
          const base = MOCK_CANDIDATES[i % MOCK_CANDIDATES.length];
          return { ...base, id: r.candidate_id ?? base.id,
            match_score: Math.round((r.match_score ?? base.match_score! / 100) * 100) };
        });
      }
      return [];
    } catch {
      return this.mockMagicSearch(query);
    }
  }

  async matchJobs(): Promise<JobMatch[]> { await this.sleep(600); return MOCK_JOBS; }

  async listMentorSlots(): Promise<MentorSlot[]> { await this.sleep(400); return MOCK_SLOTS; }

  async bookSlot(slotId: string): Promise<BookedSession> {
    await this.sleep(500);
    const slot = MOCK_SLOTS.find((s) => s.id === slotId);
    if (!slot) throw new Error('Slot not found');
    if (slot.is_booked) throw new Error('Slot already booked');
    slot.is_booked = true;
    slot.candidate_id = 'me';
    return {
      id: `sess_${slotId}`, slot_id: slot.id, mentor_name: slot.mentor_name,
      mentor_title: slot.mentor_title, mentor_company: slot.mentor_company,
      start_time: slot.start_time, end_time: slot.end_time,
      meet_link: 'https://meet.google.com/talentbank-demo', booked_at: new Date().toISOString(),
    };
  }

  async cancelSlot(slotId: string): Promise<void> {
    await this.sleep(300);
    const slot = MOCK_SLOTS.find((s) => s.id === slotId);
    if (slot) { slot.is_booked = false; slot.candidate_id = undefined; }
  }

  private async mockParseResume(file: File): Promise<ParsedResume> {
    await this.sleep(1400);
    const stem = file.name.replace(/\.[^/.]+$/, '').replace(/[_\-]+/g, ' ');
    const guessed = stem.split(' ').filter(Boolean).slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    return {
      name: guessed || 'Aisha Tan', email: 'aisha.tan@university.edu.my',
      university: 'Universiti Malaya', graduation_year: 2026,
      skills: ['TypeScript', 'Angular', 'Python', 'PostgreSQL', 'Docker', 'Machine Learning'],
      projects: [
        'Built a real-time chat platform serving 1k+ concurrent users',
        'Open-source contributor to a Python NLP library',
        'Hackathon winner — fintech credit-scoring model (2024)',
      ],
    };
  }

  private async mockMagicSearch(query: string): Promise<Candidate[]> {
    await this.sleep(700);
    const q = query.toLowerCase();
    const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length > 2);
    const scored = MOCK_CANDIDATES.map((c) => {
      const hay = `${c.name} ${c.university} ${c.skills.join(' ')} ${c.projects}`.toLowerCase();
      const overlap = tokens.filter((t) => hay.includes(t)).length;
      return { ...c, match_score: Math.min(99, (c.match_score ?? 60) + overlap * 3) };
    });
    return scored.sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));
  }

  private sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }
}

// ---------- Mock data ----------
const MOCK_JOBS: JobMatch[] = [
  { id: 'j1', title: 'Software Engineer, Platform', company: 'Shopee', company_logo: 'SH', industry: 'Technology', location: 'Kuala Lumpur', salary_range: 'RM 5,500 – 7,500', description: 'Build core checkout services handling millions of transactions per day.', required_skills: ['TypeScript', 'PostgreSQL', 'Docker', 'Microservices'], match_score: 94, posted_days_ago: 2 },
  { id: 'j2', title: 'ML Engineering Intern', company: 'Grab', company_logo: 'GR', industry: 'Technology', location: 'Petaling Jaya', salary_range: 'RM 3,500 – 4,200', description: 'Improve our ride-matching ML model alongside senior research engineers.', required_skills: ['Python', 'Machine Learning', 'TensorFlow', 'Statistics'], match_score: 88, posted_days_ago: 5 },
  { id: 'j3', title: 'Frontend Developer, Trading UI', company: 'Maybank', company_logo: 'MB', industry: 'Finance', location: 'KLCC', salary_range: 'RM 6,000 – 8,000', description: 'Craft sub-100ms responsive trading dashboards for institutional clients.', required_skills: ['Angular', 'TypeScript', 'WebSockets', 'RxJS'], match_score: 81, posted_days_ago: 1 },
  { id: 'j4', title: 'DevOps Engineer', company: 'Carsome', company_logo: 'CS', industry: 'Technology', location: 'Bangsar South', salary_range: 'RM 7,000 – 9,500', description: 'Run our Kubernetes infrastructure across three cloud regions.', required_skills: ['Docker', 'Kubernetes', 'AWS', 'Terraform'], match_score: 76, posted_days_ago: 4 },
  { id: 'j5', title: 'Data Analyst, Risk', company: 'Allianz', company_logo: 'AL', industry: 'Finance', location: 'Damansara Heights', salary_range: 'RM 4,500 – 6,000', description: 'Underwriting-model analytics for the SME portfolio.', required_skills: ['SQL', 'Python', 'Statistics', 'Tableau'], match_score: 71, posted_days_ago: 6 },
  { id: 'j6', title: 'Audit Associate', company: 'KPMG', company_logo: 'KP', industry: 'Consulting', location: 'Mont Kiara', salary_range: 'RM 4,000 – 5,200', description: 'Two-year graduate programme rotating across audit, advisory, and tax.', required_skills: ['Excel', 'ACCA', 'Communication', 'Analytics'], match_score: 64, posted_days_ago: 7 },
  { id: 'j7', title: 'Mechanical Design Engineer', company: 'Shell', company_logo: 'SL', industry: 'Engineering', location: 'Cyberjaya', salary_range: 'RM 5,800 – 7,200', description: 'Design pressure-vessel systems for upstream operations.', required_skills: ['SolidWorks', 'FEA', 'Thermodynamics'], match_score: 42, posted_days_ago: 3 },
  { id: 'j8', title: 'Manufacturing Engineer', company: 'Intel', company_logo: 'IN', industry: 'Manufacturing', location: 'Penang', salary_range: 'RM 5,200 – 7,000', description: 'Yield engineering for advanced packaging fabs.', required_skills: ['Six Sigma', 'SPC', 'Python'], match_score: 38, posted_days_ago: 9 },
];

const MOCK_CANDIDATES: Candidate[] = [
  { id: 'c1', name: 'Jason Lim', university: 'Asia Pacific University', graduation_year: 2026, skills: ['Python', 'FastAPI', 'Machine Learning'], projects: 'Built an AI agent for local retail analytics.', match_score: 94 },
  { id: 'c2', name: 'Aisha Rahman', university: 'Universiti Malaya', graduation_year: 2025, skills: ['Angular', 'TypeScript', 'Tailwind CSS'], projects: 'Developed a robust frontend ecosystem for a hackathon.', match_score: 88 },
  { id: 'c3', name: 'Marcus Wei', university: 'Sunway University', graduation_year: 2026, skills: ['PostgreSQL', 'Supabase', 'pgvector'], projects: 'Architected a semantic search database for documents.', match_score: 79 },
  { id: 'c4', name: 'Sarah Chong', university: "Taylor's University", graduation_year: 2024, skills: ['Java', 'Spring Boot', 'AWS'], projects: 'Migrated a legacy monolith to scalable microservices.', match_score: 68 },
  { id: 'c5', name: 'Devan Raj', university: 'Multimedia University', graduation_year: 2025, skills: ['React', 'Node.js', 'MongoDB'], projects: 'Created a real-time collaborative code editor.', match_score: 52 },
  { id: 'c6', name: 'Priya Subramaniam', university: 'Universiti Sains Malaysia', graduation_year: 2026, skills: ['Python', 'TensorFlow', 'Statistics'], projects: 'Trained a credit-scoring model for SME lending.', match_score: 47 },
];

const SLOT_HOURS = [[9, 30], [11, 0], [14, 0], [16, 30]];

function buildSlots(): MentorSlot[] {
  const mentors = [
    { mentor_id: 'm1', mentor_name: 'Daniel Lim', mentor_title: 'Staff Engineer', mentor_company: 'Grab', mentor_avatar: 'DL' },
    { mentor_id: 'm2', mentor_name: 'Priya Subramaniam', mentor_title: 'VP, Technology', mentor_company: 'Maybank', mentor_avatar: 'PS' },
    { mentor_id: 'm3', mentor_name: 'Ahmad Faiz', mentor_title: 'Director of ML', mentor_company: 'Shopee', mentor_avatar: 'AF' },
    { mentor_id: 'm4', mentor_name: 'Wei Lin Chua', mentor_title: 'Senior Recruiter', mentor_company: 'KPMG', mentor_avatar: 'WC' },
  ];
  const out: MentorSlot[] = [];
  const today = new Date();
  let i = 0;
  for (const m of mentors) {
    for (let d = 0; d < 3; d++) {
      for (const [h, mm] of SLOT_HOURS) {
        const start = new Date(today);
        start.setDate(today.getDate() + d);
        start.setHours(h, mm, 0, 0);
        const end = new Date(start);
        end.setMinutes(end.getMinutes() + 30);
        out.push({ id: `slot_${i}`, ...m, start_time: start.toISOString(), end_time: end.toISOString(), is_booked: i % 7 === 0 && i > 0 });
        i++;
      }
    }
  }
  return out;
}

const MOCK_SLOTS = buildSlots();
