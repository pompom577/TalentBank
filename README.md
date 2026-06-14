# TalentBank

AI-powered career fair platform. Students upload resumes and get matched to jobs semantically. Recruiters search the candidate pool with natural language. Admins watch the event live.

**Stack:** FastAPI · Python 3.12 · OpenAI GPT-4o-mini + text-embedding-3-small · Supabase (PostgreSQL + pgvector + Realtime + Auth) · Angular 19 (Signals) · PrimeNG 19 · Tailwind CSS · Docker

---

## How it works

1. A student uploads a PDF resume. GPT-4o-mini extracts a structured profile (name, skills, university, graduation year, projects).
2. The profile is converted into a 1536-dimension vector via OpenAI embeddings and stored in Supabase pgvector.
3. Jobs go through the same embedding pipeline.
4. Match scores are computed via cosine similarity — semantic search, not keyword matching.
5. Recruiters type natural-language queries ("Python ML student graduating 2026") and get ranked candidates back in real time.
6. Admins see live counters, booth leaderboards, and an applications-over-time chart updated via Supabase Realtime.

---

## Project structure

```
Talentbank_hack_V1/     FastAPI AI backend
├── main.py             All API endpoints, auth, embedding, PDF parsing
├── supabase/
│   └── schema.sql      Tables, pgvector indexes, RPCs, RLS policies
├── data/               Mock JSON fixtures (candidates, jobs, metrics)
├── tests/              pytest suite (13 tests)
├── Dockerfile
└── .env.example

frontend/               Angular 19 SPA
├── src/app/features/
│   ├── student/        Resume upload, job feed, mentor booking
│   ├── employer/       Virtual booth, magic search, applicant table
│   └── admin/          Live dashboard, slot management, user controls
├── src/app/core/
│   ├── stores/         AuthStore, AdminStore (Angular Signals)
│   └── services/       SupabaseService, OfflineFallbackService
└── src/environments/
```

---

## Quickstart (demo — no keys needed)

**Terminal 1 — backend:**

```bash
cd Talentbank_hack_V1
./venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
./venv/bin/python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — frontend:**

```bash
cd frontend
npm install
npm start          # opens http://localhost:4200
```

Verify the backend is up:

```bash
curl http://127.0.0.1:8000/health
# {"status":"ok","openai":false,"supabase":false,"fallback":true}
```

`"fallback": true` means mock mode — all flows work with zero external dependencies.

**Log in** at `http://localhost:4200/login` using the one-click demo role buttons: **Candidate**, **Recruiter**, or **Admin**.

---

## Running with Docker

```bash
cd Talentbank_hack_V1
docker build -t talentbank-api .
docker run --env-file .env -p 8000:8000 talentbank-api
```

---

## Live mode (real Supabase + OpenAI)

1. Run `Talentbank_hack_V1/supabase/schema.sql` in the Supabase SQL editor.
2. Fill in `Talentbank_hack_V1/.env`:

```env
OPENAI_API_KEY=sk-...
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=eyJ...
MOCK_MODE=false
```

3. Assign roles server-side — roles live in `app_metadata` (not `user_metadata`, which users can self-edit):

```js
supabase.auth.admin.updateUserById(uid, { app_metadata: { role: 'recruiter' } })
// roles: 'candidate' | 'recruiter' | 'admin'
```

4. Restart the backend. `curl /health` should show `"openai": true, "supabase": true`.

In live mode the API requires a Supabase JWT on every route (`Authorization: Bearer <token>`). Role requirements: magic search and embed-job need `recruiter` or `admin`; metrics needs `admin`; embed-candidate is scoped to the caller's own row.

---

## API reference

| Method | Route | Auth required | Description |
|---|---|---|---|
| `GET` | `/health` | None | Service status + mode flags |
| `POST` | `/api/parse-resume` | Any signed-in user | Multipart PDF → structured profile JSON |
| `POST` | `/api/embed-candidate` | Owner or admin | Embed and store a candidate profile |
| `POST` | `/api/embed-job` | recruiter / admin | Embed and upsert a job listing |
| `POST` | `/api/magic-search` | recruiter / admin | Natural-language candidate search |
| `POST` | `/api/match-jobs` | Any signed-in user | Ranked job matches for a candidate |
| `GET` | `/api/metrics` | admin | Live event metrics |

Interactive docs: `http://127.0.0.1:8000/docs`

---

## Tests

```bash
# Backend (13 tests)
cd Talentbank_hack_V1 && ./venv/bin/python -m pytest -q

# Frontend (5 tests)
cd frontend && npx jest
```

---

## Security model

- RLS is enabled on all 8 Supabase tables. Candidates read/write only their own row. Chat messages must carry the sender's real role. Recruiters cannot read candidate rows directly — they go through the `/api/magic-search` endpoint.
- The FastAPI service uses the Supabase service key (bypasses RLS) and performs its own JWT + role checks in code.
- In `MOCK_MODE=false`, OpenAI failures return `502/503` — the service never silently stores a fake embedding that would corrupt future search results.
- Roles are read from `app_metadata` (server-set) and never from `user_metadata` (user-editable).

---

## Demo script

See [DEMO.md](DEMO.md) for the full stage-ready walkthrough: startup commands, three-act demo flow (Student → Recruiter → Admin), curl examples, and a troubleshooting table.

---

## Prototype status

The AI matching engine, security model, and API are production-ready. The frontend currently uses mock data for slot booking, the employer applicant list, and admin slot management — the UI is complete but those calls don't yet write to Supabase. Closing the gap requires wiring ~4–5 service methods to real Supabase queries; the stores and components are already built correctly.
