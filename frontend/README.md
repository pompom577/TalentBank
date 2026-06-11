# TalentBank Career Fair — Setup & Run Guide

A full-stack AI-powered career fair platform. Angular 21 frontend + FastAPI backend + Supabase.

---

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 20+ | https://nodejs.org |
| Python | 3.10+ | https://python.org |
| Angular CLI | 21 | `npm install -g @angular/cli` |

---

## 1. Clone and install dependencies

```bash
# Install frontend dependencies
cd frontend
npm install

# Install backend dependencies
cd ../Talentbank_hack_V1
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

---

## 2. Configure environment variables

### Backend — `Talentbank_hack_V1/.env`

Copy the example and fill in your keys:

```bash
cp Talentbank_hack_V1/.env.example Talentbank_hack_V1/.env
```

```env
OPENAI_API_KEY=sk-...            # Optional — falls back to deterministic embeddings
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_KEY=eyJ...      # service_role key (not anon)
CORS_ORIGINS=http://localhost:4200
MOCK_MODE=true                   # Set false when Supabase is configured
OPENAI_PARSE_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
```

> **Demo mode:** Leave `MOCK_MODE=true` and omit Supabase/OpenAI keys. The backend uses
> in-memory mock data and a deterministic fallback embedder — no external services needed.

### Frontend — `frontend/src/environments/environment.ts`

```ts
export const environment = {
  production: false,
  supabaseUrl:     'https://YOUR_PROJECT.supabase.co',
  supabaseAnonKey: 'YOUR_ANON_KEY',   // anon/public key
  fastApiBaseUrl:  'http://localhost:8000',
};
```

---

## 3. Supabase setup (skip if using demo/mock mode)

1. Create a new project at https://supabase.com
2. In the **SQL Editor**, run `Talentbank_hack_V1/supabase/schema.sql` — creates all tables, indexes, RPC functions, and triggers
3. Go to **Authentication → Providers** and enable Email and (optionally) Google OAuth
4. Set `redirectTo` for Google OAuth to `http://localhost:4200/auth/callback`
5. When creating users, set `role` in `user_metadata` to `candidate`, `recruiter`, or `admin`

---

## 4. Run the application

Open two terminals:

**Terminal 1 — FastAPI backend**
```bash
cd Talentbank_hack_V1
source venv/bin/activate        # Windows: venv\Scripts\activate
uvicorn main:app --reload --port 8000
```

The API is now available at `http://localhost:8000`. Check `http://localhost:8000/health` to confirm.

**Terminal 2 — Angular frontend**
```bash
cd frontend
npm start
```

The app opens at `http://localhost:4200`.

---

## 5. Demo without any credentials

The app works fully offline with no accounts required:

1. Start both servers as above (with `MOCK_MODE=true` in `.env`)
2. Open `http://localhost:4200`
3. Use the **Candidate / Recruiter / Admin** role buttons in the navbar to switch portals instantly

No Supabase account, no OpenAI key, no login needed.

---

## 6. Running tests

**Backend**
```bash
cd Talentbank_hack_V1
source venv/bin/activate
pytest tests/
```

**Frontend**
```bash
cd frontend
npm test
```

---

## Project structure

```
Talentbank/
├── frontend/                        # Angular 21 app
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/
│   │   │   │   ├── guards/          # authGuard, roleGuard, eventOpenGuard
│   │   │   │   ├── services/        # SupabaseService, OfflineFallbackService
│   │   │   │   └── stores/          # AuthStore, AdminStore (Signal-based)
│   │   │   ├── features/
│   │   │   │   ├── admin/           # Dashboard, Companies, Users, Slots
│   │   │   │   ├── auth/            # Login, EventClosed
│   │   │   │   ├── employer/        # Booth, Magic Search, Applicants
│   │   │   │   └── student/         # Onboarding, Jobs, Sessions
│   │   │   └── shared/              # Models, Toast, OfflineBanner
│   │   ├── assets/mock/mock_data.json
│   │   └── environments/environment.ts
│   └── package.json
│
└── Talentbank_hack_V1/              # FastAPI backend
    ├── main.py                      # All API routes
    ├── supabase/schema.sql          # DB schema, RPCs, triggers
    ├── data/                        # Mock JSON fallback data
    ├── tests/test_api.py
    └── requirements.txt
```

---

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Service health + feature flags |
| POST | `/api/parse-resume` | Upload PDF → extract name, skills, university |
| POST | `/api/embed-candidate` | Store candidate embedding for search |
| POST | `/api/embed-job` | Store job embedding for matching |
| POST | `/api/magic-search` | Natural-language candidate search |
| POST | `/api/match-jobs` | Rank jobs by candidate similarity |
| GET | `/api/metrics` | Live event metrics (falls back to mock) |

Full interactive docs: `http://localhost:8000/docs`

---

## User roles

| Role | Portal | Access |
|------|--------|--------|
| `candidate` | `/student/*` | Resume upload, job feed, mentor sessions |
| `recruiter` | `/employer/*` | Virtual booth, AI candidate search, applicants |
| `admin` | `/admin/*` | Live dashboard, company management, user roles, mentor slots |
