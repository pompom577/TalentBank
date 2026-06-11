# TalentBank AI Career Fair — Team Assignment (4 Members)

**Tech Stack:** Angular 19 (Signals) · FastAPI · Supabase (PostgreSQL + pgvector + Realtime) · PrimeNG 19 · Tailwind CSS

---

## Role Overview

| Member | Role | Primary Focus |
|---|---|---|
| **Person A** | Full-Stack (AI/Backend) | FastAPI microservice, all AI/embedding logic, Supabase schema & RPC |
| **Person B** | Frontend (Student Portal) | Angular Student Portal — resume upload, job feed, booking UI |
| **Person C** | Frontend (Employer Hub) | Angular Employer Hub — booth, chat, magic search, candidate ranking |
| **Person D** | Full-Stack (Admin + DevOps) | Admin Dashboard, Angular auth/routing, Supabase RLS, offline fallback, mock data |

> **Integration rule:** Person A owns all FastAPI endpoints and Supabase DB objects. B, C, D consume APIs built by A. Coordinate schema changes via A first.

---

---

# 👤 PERSON A — AI/Backend Engineer

**Owns:** FastAPI microservice · Supabase schema · pgvector embeddings · Supabase RPCs · OpenAI integration

---

## Development Tasks

### X-3 — FastAPI Project Setup
- [ ] Scaffold FastAPI project with `uvicorn`, `openai`, `pgvector`, `supabase-py`, `pdfplumber` dependencies
- [ ] Set up `.env` for `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`
- [ ] Configure CORS to allow Angular dev server origin

### X-1 (Partial) — Supabase Schema
- [ ] Create `candidates` table: `id`, `user_id`, `name`, `skills[]`, `university`, `graduation_year`, `projects`, `resume_url`, `embedding vector(1536)`
- [ ] Create `jobs` table: `id`, `company_id`, `title`, `description`, `required_skills[]`, `embedding vector(1536)`
- [ ] Create `mentor_slots` table: `id`, `mentor_id`, `start_time`, `end_time`, `is_booked`, `candidate_id`
- [ ] Create `booth_visits` table: `id`, `booth_id`, `candidate_id`, `visited_at`
- [ ] Create `chat_messages` table: `id`, `booth_id`, `sender_id`, `role`, `message`, `created_at`
- [ ] Create `interview_invitations` table: `id`, `recruiter_id`, `candidate_id`, `company_id`, `created_at`
- [ ] Enable `pgvector` extension in Supabase SQL editor

### Substory 1.2 — FastAPI Resume Parser
- [ ] Create `POST /api/parse-resume` endpoint (accepts multipart PDF)
- [ ] Integrate `pdfplumber` to extract raw text from uploaded PDF
- [ ] Call OpenAI `gpt-4o-mini` with prompt to extract `name`, `skills`, `university`, `graduation_year`, `projects` as structured JSON
- [ ] Return structured JSON payload; return HTTP 422 for non-PDF or empty body

### Substory 2.1 — Job Embedding Endpoint
- [ ] Create `POST /api/embed-job` endpoint (accepts `title`, `company_id`, `description`, `required_skills`)
- [ ] Generate embedding via OpenAI `text-embedding-3-small` on job description text
- [ ] Upsert job row + embedding into Supabase `jobs` table

### Substory 2.2 — Candidate Embedding Endpoint & RPC
- [ ] Create `POST /api/embed-candidate` endpoint (accepts `candidate_id` + resume text)
- [ ] Generate embedding via OpenAI `text-embedding-3-small`
- [ ] Store embedding in Supabase `candidates` table
- [ ] Write Supabase SQL RPC `match_jobs(candidate_id uuid)` using `pgvector` cosine similarity (`<=>`) returning job list ordered by score

### Substory 5.1 — Magic Search Endpoint
- [ ] Create `POST /api/magic-search` endpoint (accepts `{"query": "..."}`)
- [ ] Embed the query string using OpenAI `text-embedding-3-small`
- [ ] Call Supabase RPC `match_candidates(query_embedding)` using `pgvector` cosine similarity
- [ ] Return top-N ranked candidates with `match_score`; return HTTP 422 for empty query

### Substory 7.1 — Telemetry RPC
- [ ] Write Supabase SQL RPC `get_live_metrics()` returning: `total_logins`, `resumes_parsed`, `active_sessions`, top 5 booths by `booth_visits` count

### X-7 — Mock JSON Data
- [ ] Prepare `mock_jobs.json` (10 job entries with realistic titles, skills, scores)
- [ ] Prepare `mock_candidates.json` (10 candidate entries with varied skills, graduation years, scores)
- [ ] Prepare `mock_metrics.json` (live metrics snapshot for Admin Dashboard fallback)

---

## Test Cases to Execute

| Test ID | Description |
|---|---|
| TC-1-2-01 | Parse valid PDF with full resume data → HTTP 200 + correct JSON fields |
| TC-1-2-02 | Parse PDF with minimal data → HTTP 200, missing fields are empty not errors |
| TC-1-2-03 | Send non-PDF to parser → HTTP 400 or 422 |
| TC-1-2-04 | Send empty body to parser → HTTP 422 |
| TC-1-2-05 | Skills extracted correctly from PDF |
| TC-1-2-06 | Graduation year extracted correctly from PDF |
| TC-2-1-01 | Embed job via API → HTTP 200 + embedding stored in Supabase |
| TC-2-1-02 | Missing description on embed-job → HTTP 422 |
| TC-2-1-03 | Job row exists in Supabase with non-null embedding after ingestion |
| TC-2-2-01 | Candidate embedding generated and stored on profile save |
| TC-2-2-02 | `match_jobs()` RPC returns ranked job list |
| TC-2-2-03 | Highly matched job ranks first in RPC result |
| TC-2-2-04 | RPC returns empty array when no jobs in DB |
| TC-5-1-01 | Valid NL query returns ranked candidates |
| TC-5-1-02 | Semantically relevant candidate ranks higher |
| TC-5-1-03 | Empty query → HTTP 422 |
| TC-5-1-04 | Niche query with no matches → HTTP 200, empty array |
| TC-7-1-01 | `get_live_metrics()` returns correct JSON structure |
| TC-7-1-02 | Metrics reflect new login increment |
| TC-7-1-03 | Top 5 booths sorted by visit count |

---

---

# 👤 PERSON B — Frontend Engineer (Student Portal)

**Owns:** Angular Student Portal — `/student` routes · Resume upload UI · Job feed · Mentor booking UI · `ProfileStore` · `CandidateStore`

---

## Development Tasks

### X-2 (Partial) — Angular Project Scaffold
- [ ] Scaffold Angular 19 workspace (`ng new talentbank --standalone --routing`)
- [ ] Install and configure PrimeNG 19, Tailwind CSS, `tailwindcss-primeui` plugin
- [ ] Set up global `@layer theme, tailwind-base, primeng, tailwind-utilities` in `styles.css`
- [ ] Create shared `ApiService` (HttpClient wrapper pointing to FastAPI base URL)
- [ ] Create shared `SupabaseService` (Supabase JS client singleton)

### X-4 (Partial) — Student Routes
- [ ] Define `/student` route group: `/student/onboarding`, `/student/jobs`, `/student/sessions`
- [ ] Apply `canActivate` route guard: redirect unauthenticated users to `/login`
- [ ] Apply role guard: redirect non-`candidate` roles away from `/student`

### Substory 1.1 — File Upload UI
- [ ] Build drag-and-drop file upload component using PrimeNG `FileUpload`
- [ ] Restrict accepted types to `.pdf` with client-side validation; show error for invalid type
- [ ] Block files > 5MB with inline error message
- [ ] Show PrimeNG `ProgressBar` + spinner during upload and parsing

### Substory 1.3 — Profile Auto-Population
- [ ] Create Signal-based `ProfileStore` with `signal()` for each profile field
- [ ] On successful parse response from FastAPI, populate `ProfileStore` signals
- [ ] Build editable profile form with PrimeNG `InputText`, `Chips` (skills), `InputNumber` (graduation year)
- [ ] On "Save Profile" confirm: `POST` to Supabase `candidates` table via `SupabaseService`
- [ ] After save, call `POST /api/embed-candidate` to trigger embedding generation
- [ ] Show PrimeNG `Toast` success notification on save
- [ ] Validate required fields (name); show inline error if empty on submit

### Substory 2.3 — Job Feed UI
- [ ] Create Signal-based `CandidateStore` with `signal()` for ranked job list
- [ ] On `/student/jobs` load, call Supabase RPC `match_jobs(candidate_id)` and populate store
- [ ] Build job feed using PrimeNG `DataView` — each card shows job title, company, Match Score `ProgressBar`
- [ ] Add industry filter dropdown and score threshold slider using `computed()` Signal
- [ ] Show "No matching jobs found" empty state when filtered list is empty

### Substory 3.2 — Booking UI
- [ ] Build mentor profile page listing available slots as PrimeNG `Calendar` or card grid
- [ ] "Book" button calls Supabase `UPDATE` on `mentor_slots` setting `is_booked = true`, `candidate_id = current user`
- [ ] Show PrimeNG `Dialog` with mentor name, date, time confirmation before confirming booking
- [ ] Grey out or hide already-booked slots

### Substory 3.3 — Booking Confirmation & My Sessions
- [ ] Build `/student/sessions` page listing all booked slots for current candidate
- [ ] Display mentor name, time, Google Meet stub link per session card
- [ ] Add "Cancel" button; disable if session starts within 1 hour (compare `Date.now()` to slot `start_time`)
- [ ] On cancel, call Supabase `UPDATE` reverting `is_booked = false`, `candidate_id = null`

---

## Test Cases to Execute

| Test ID | Description |
|---|---|
| TC-1-1-01 | Upload valid PDF via drag-and-drop |
| TC-1-1-02 | Upload valid PDF via file browser click |
| TC-1-1-03 | Upload non-PDF file → inline error |
| TC-1-1-04 | Upload PDF > 5MB → blocked with error |
| TC-1-1-05 | Upload exactly 5MB PDF → accepted |
| TC-1-1-06 | Progress bar completes on successful upload |
| TC-1-3-01 | Parsed data populates all form fields |
| TC-1-3-02 | Student can manually edit pre-filled fields |
| TC-1-3-03 | Profile saves to Supabase on confirm |
| TC-1-3-04 | Success toast appears after save |
| TC-1-3-05 | Empty required field blocks save |
| TC-2-3-01 | Job feed loads on page entry |
| TC-2-3-02 | Match Score displayed per job card |
| TC-2-3-03 | Jobs ordered by score descending |
| TC-2-3-04 | Industry filter narrows results |
| TC-2-3-05 | Score threshold filter works |
| TC-2-3-06 | Empty state shown when no jobs match filter |
| TC-3-2-01 | Available slots displayed on mentor profile |
| TC-3-2-02 | Candidate books an available slot |
| TC-3-2-03 | Booked slot no longer bookable by another candidate |
| TC-3-2-05 | Confirmation dialog displays correct session details |
| TC-3-3-01 | Booked session appears in "My Sessions" |
| TC-3-3-02 | Google Meet stub link shown per session |
| TC-3-3-03 | Cancellation allowed > 1 hour before session |
| TC-3-3-04 | Cancellation blocked < 1 hour before session |

---

---

# 👤 PERSON C — Frontend Engineer (Employer Hub)

**Owns:** Angular Employer Hub — `/employer` routes · Virtual booth UI · Live chat · Magic search · Candidate ranking · `RecruiterStore` · `ChatStore`

---

## Development Tasks

### X-4 (Partial) — Employer Routes
- [ ] Define `/employer` route group: `/employer/booth`, `/employer/search`, `/employer/applicants`
- [ ] Apply `canActivate` route guard: redirect unauthenticated users to `/login`
- [ ] Apply role guard: redirect non-`recruiter` roles away from `/employer`

### Substory 4.1 — Booth Profile Management Form
- [ ] Build employer onboarding/edit form with PrimeNG `InputText` (name), `Editor` (about), `FileUpload` (logo)
- [ ] On submit: upload logo to Supabase Storage, save company data to Supabase `companies` table
- [ ] Show inline validation error if name is empty
- [ ] Reject non-image logo uploads with inline error message
- [ ] On update, call Supabase `UPSERT` on the `companies` row

### Substory 4.2 — Public Booth Page
- [ ] Build candidate-facing booth page at `/employer/:id`
- [ ] Display company logo (from Supabase Storage URL), name, and About section
- [ ] Add PrimeNG `TabView` with tabs: Overview / Open Roles / Chat
- [ ] "Open Roles" tab fetches and displays jobs from Supabase `jobs` table filtered by `company_id`
- [ ] On page load, insert row into Supabase `booth_visits` with `booth_id` + `candidate_id`

### Substory 4.3 — Live Text Chat Widget
- [ ] Create Signal-based `ChatStore` with `signal()` for message array
- [ ] Subscribe to Supabase Realtime channel `chat:booth_id` on Chat tab activation
- [ ] Build chat UI: scrollable message list + PrimeNG `InputText` + Send button
- [ ] On send: insert row to `chat_messages` table; update `ChatStore` signal on broadcast event
- [ ] Disable Send button when input is empty
- [ ] Unsubscribe from Realtime channel on component destroy

### Substory 5.2 — Magic Search UI
- [ ] Build Talent Search page in Employer Hub with PrimeNG `InputText` search bar + search button
- [ ] Create Signal-based `RecruiterStore` with `signal()` for search results
- [ ] On submit: call `POST /api/magic-search` via `ApiService`; show PrimeNG `Skeleton` during call
- [ ] On response: populate `RecruiterStore` signal with ranked candidates
- [ ] Show "No candidates found" empty state for empty results
- [ ] Clear previous results before populating new results on each new query

### Substory 6.1 — Applicant List View
- [ ] Build applicant list page using PrimeNG `Table` with sortable columns (name, university, score, year)
- [ ] Render AI Match Score as a color-coded `ProgressBar` per row: green > 75%, yellow 50–75%, red < 50%
- [ ] Add graduation year filter dropdown; use `computed()` Signal to reactively filter list without page reload

### Substory 6.2 — Candidate Detail Drawer
- [ ] On table row click, open PrimeNG `Sidebar` displaying full candidate profile (name, skills, university, graduation year, projects)
- [ ] Add "Invite to Interview" button; on click: insert row to Supabase `interview_invitations` table
- [ ] Show PrimeNG `Toast` confirmation after invite; disable "Invite to Interview" button for that candidate
- [ ] Drawer closes on close button click or clicking outside

---

## Test Cases to Execute

| Test ID | Description |
|---|---|
| TC-4-1-01 | Employer submits booth profile → saved to Supabase + logo in Storage |
| TC-4-1-02 | Company name is required → validation error blocks save |
| TC-4-1-03 | Non-image file rejected for logo upload |
| TC-4-1-04 | Employer can update existing booth profile |
| TC-4-2-01 | Booth page renders correctly for candidate |
| TC-4-2-02 | TabView shows Overview, Open Roles, Chat tabs |
| TC-4-2-03 | Open Roles tab shows job listings |
| TC-4-2-04 | Booth visit tracked in Supabase on page load |
| TC-4-3-01 | Candidate can send a chat message |
| TC-4-3-02 | Recruiter sees candidate message in real-time |
| TC-4-3-03 | Recruiter reply visible to candidate in real-time |
| TC-4-3-04 | Candidate cannot send empty message |
| TC-4-3-05 | Chat scoped to booth — no cross-booth leakage |
| TC-5-2-01 | Recruiter types query and gets ranked results |
| TC-5-2-02 | Loading skeleton shown during API call |
| TC-5-2-03 | "No results found" state shown for empty query |
| TC-5-2-04 | Previous results cleared on new query |
| TC-6-1-01 | Applicant list renders with Match Score bars |
| TC-6-1-02 | Green bar for score > 75% |
| TC-6-1-03 | Yellow bar for score 50–75% |
| TC-6-1-04 | Red bar for score < 50% |
| TC-6-1-05 | Graduation year filter re-sorts list reactively |
| TC-6-2-01 | Clicking candidate row opens detail drawer |
| TC-6-2-02 | "Invite to Interview" button sends invitation |
| TC-6-2-03 | Invite button disabled after invite sent |
| TC-6-2-04 | Drawer closes on close button or outside click |

---

---

# 👤 PERSON D — Full-Stack (Admin + Infrastructure)

**Owns:** Admin Dashboard · Angular Auth/Routing · Supabase RLS policies · WebSocket fallback · `AuthStore` · `AdminStore` · Slot management admin UI · Mock data wiring

---

## Development Tasks

### X-1 (Partial) — Supabase Auth & RLS
- [ ] Configure Supabase Auth: email/password + Google OAuth provider
- [ ] Add `role` field to Supabase Auth user metadata (`candidate`, `recruiter`, `admin`)
- [ ] Write RLS policy for `candidates`: users can only read/write their own row
- [ ] Write RLS policy for `chat_messages`: candidates can insert; recruiters can insert; scoped to `booth_id`
- [ ] Write RLS policy for `mentor_slots`: candidates can only UPDATE `is_booked` + `candidate_id` on unbooked rows (prevents double-booking)
- [ ] Write RLS policy for `interview_invitations`: recruiters can insert; candidates can only read own rows
- [ ] Create Supabase Storage bucket `resumes` (private) and `logos` (public)

### X-5 — AuthStore Signal Service
- [ ] Create `AuthStore` injectable Signal service
- [ ] Implement `login(email, password)` and `loginWithGoogle()` via Supabase Auth
- [ ] Expose `currentUser = signal<User | null>(null)` and `role = computed(() => ...)`
- [ ] Implement `logout()` clearing session
- [ ] Use `effect()` to persist session token to `localStorage`; restore on app init via `supabase.auth.getSession()`
- [ ] Build `/login` page with PrimeNG `InputText` fields + "Sign in with Google" button

### X-4 (Partial) — Route Guards & Admin Routes
- [ ] Implement `AuthGuard` (`canActivate`): redirect to `/login` if no session
- [ ] Implement `RoleGuard`: check `AuthStore.role()` signal; redirect to own dashboard if wrong role
- [ ] Define `/admin` route group: `/admin/dashboard`, `/admin/companies`, `/admin/users`, `/admin/slots`
- [ ] Apply `canActivate: [AuthGuard, RoleGuard]` with `data: { role: 'admin' }` on all admin routes

### Substory 3.1 — Slot Management Admin UI
- [ ] Build `/admin/slots` page with mentor selector dropdown and PrimeNG `Calendar` date/time pickers
- [ ] Validate end time > start time before allowing "Publish Slot"
- [ ] On publish: insert row to Supabase `mentor_slots` with `is_booked = false`
- [ ] List all existing slots in a PrimeNG `Table` with option to delete unpublished slots

### Substory 7.2 — AdminStore & Realtime Subscriptions
- [ ] Create `AdminStore` injectable Signal service
- [ ] On init: call `get_live_metrics()` RPC to populate initial metric signals
- [ ] Subscribe to Supabase Realtime on `candidates`, `booth_visits`, `chat_messages` table changes
- [ ] On each broadcast event, update corresponding source `signal()` in `AdminStore`
- [ ] Use `effect()` to write full metric state to `localStorage` on every signal change

### Substory 7.3 — Live Hype Dashboard UI
- [ ] Build `/admin/dashboard` full-screen page with animated PrimeNG `Card` counter components
- [ ] Use `@for` over `computed()` signal for Top Booths leaderboard
- [ ] Integrate PrimeNG `Chart` (Chart.js) for applications-over-time line graph
- [ ] Apply Tailwind dark-mode classes + `tailwindcss-primeui` tokens for premium look

### Substory 8.1 — WebSocket Fallback
- [ ] Implement Supabase Realtime channel reconnect logic in `AdminStore`
- [ ] On WebSocket disconnect event, display stale-data banner: *"Live updates paused — showing cached data"*
- [ ] On reconnect, re-subscribe and hide the banner
- [ ] On app load, if Supabase is unreachable, populate all stores from `localStorage` mock JSON fallback

### Substory 8.2 — Admin Event Management Controls
- [ ] Build `/admin/companies` panel: add company form, list existing companies with "Remove" button; assign booth tier (Gold / Silver / Bronze)
- [ ] Build `/admin/users` table: list all users, dropdown to change role, save via Supabase Admin API (`updateUserById`)
- [ ] Add event start/end `PrimeNG InputSwitch` toggle; store state in Supabase `event_config` table; apply to login route guard check

### X-6 — Offline Fallback Wiring
- [ ] In `CandidateStore`, `RecruiterStore`, `ChatStore`: add `effect()` to sync signal state to `localStorage`
- [ ] On `SupabaseService` error/timeout, silently load from `localStorage` mock JSON files prepared by Person A
- [ ] Show non-blocking "Demo mode — using cached data" banner when fallback is active

---

## Test Cases to Execute

| Test ID | Description |
|---|---|
| TC-3-1-01 | Admin creates a new mentor slot |
| TC-3-1-02 | Admin cannot create slot with end time before start time |
| TC-3-1-03 | Published slot appears in candidate-facing view |
| TC-3-2-04 | Double-booking blocked by RLS |
| TC-7-2-01 | Dashboard counter updates when new candidate registers |
| TC-7-2-02 | Dashboard updates when new booth visit occurs |
| TC-7-2-03 | Metrics cached to localStorage on each update |
| TC-7-3-01 | All metric counter cards render |
| TC-7-3-02 | Top Booths leaderboard renders correctly |
| TC-7-3-03 | Applications-over-time chart renders |
| TC-7-3-04 | Dashboard has dark mode styling |
| TC-8-1-01 | Dashboard continues showing data when internet drops |
| TC-8-1-02 | Stale-data indicator badge shown on disconnect |
| TC-8-1-03 | Dashboard resumes live updates on reconnect |
| TC-8-2-01 | Admin adds a new company |
| TC-8-2-02 | Admin removes a company |
| TC-8-2-03 | Admin promotes candidate to recruiter role |
| TC-8-2-04 | Event start toggle gates login access |
| TC-8-2-05 | Event stop toggle blocks new logins |
| TC-X-01 | Unauthenticated user redirected from `/student` |
| TC-X-02 | Candidate cannot access `/admin` route |
| TC-X-03 | Recruiter cannot access `/admin` route |
| TC-X-04 | Auth session persists on page refresh |
| TC-X-05 | Mock JSON fallback loads when Supabase unreachable |
| TC-X-06 | OAuth login flow completes |

---

---

# Dependency & Integration Map

```
Person A (Backend/AI)
    └── Provides endpoints consumed by B, C, D:
        POST /api/parse-resume     → consumed by Person B
        POST /api/embed-candidate  → consumed by Person B
        POST /api/embed-job        → consumed by Person A (seeding)
        POST /api/magic-search     → consumed by Person C
        Supabase RPCs              → consumed by B, C, D

Person D (Auth/Infra)
    └── Provides foundation consumed by B and C:
        AuthStore                  → consumed by B, C
        SupabaseService singleton  → consumed by B, C
        Route guards               → consumed by B, C
        RLS policies               → enforces all DB rules for B, C
```

---

# Suggested Build Order (Hackathon Timeline)

| Hour | A | B | C | D |
|---|---|---|---|---|
| 0–2 | FastAPI scaffold + parse-resume endpoint | Angular scaffold + PrimeNG setup | Wait for D's auth scaffold | Supabase schema + Auth + AuthStore + Route guards |
| 2–4 | embed-candidate + embed-job + match_jobs RPC | File upload UI + ProfileStore | Booth form + public booth page | Slot management admin UI |
| 4–6 | magic-search endpoint + get_live_metrics RPC | Job feed UI + filters | Chat widget + Realtime sub | AdminStore + Live Hype dashboard |
| 6–7 | Seed mock data; assist B/C with integration bugs | My Sessions + cancellation logic | Magic search UI + candidate ranking | WebSocket fallback + offline cache |
| 7–8 | **Full demo rehearsal — everyone** | | | |
