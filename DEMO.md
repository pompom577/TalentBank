# TalentBank — Demo Runbook

How to demo the AI Career Fair app end-to-end. Two modes:

- **Mock mode (default)** — zero keys, zero setup, works offline. Use this for live presentations; nothing external can fail on stage.
- **Live mode** — real Supabase + OpenAI. Use for technical deep-dives. Requires the setup in section 5.

---

## 1. Start the app (mock mode)

Terminal 1 — backend (FastAPI on :8000):

```bash
cd Talentbank_hack_V1
./venv/bin/python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2 — frontend (Angular on :4200, opens browser automatically):

```bash
cd frontend
npm start
```

Sanity check before you present:

```bash
curl -s http://127.0.0.1:8000/health
# expect: {"status":"ok","openai":false,"supabase":false,"fallback":true}
```

`"fallback": true` means mock mode — every flow below works with no keys and no network.

---

## 2. Demo script (suggested order: Student → Employer → Admin)

Log in via the **demo role buttons** on the login page (`http://localhost:4200/login`):
**Candidate**, **Recruiter**, or **Admin** — no credentials needed in demo mode.

### Act 1 — Student (log in as Candidate)

1. **Resume upload** (`/student/onboarding`): drag-and-drop any PDF resume.
   - Talking point: the backend extracts text and structures it into name /
     skills / university / graduation year / projects (GPT-4o-mini in live
     mode; a heuristic parser in mock mode).
   - Try the failure paths: a `.txt` file is rejected inline; files over 5MB
     are blocked — both client-side *and* enforced by the API (HTTP 413).
2. **Profile auto-population**: parsed fields land in an editable form. Edit
   one field, save — a toast confirms, and the profile is embedded for
   matching.
3. **Job feed** (`/student/jobs`): ranked jobs with match-score bars.
   - Talking point: pgvector cosine similarity between the candidate's resume
     embedding and each job embedding — not keyword matching.
   - Show the industry filter and score threshold slider (reactive signals).
4. **Mentor booking** (`/student/sessions`): book a slot, show the
   confirmation dialog, then point out the booked slot is no longer available.

### Act 2 — Employer (log out, log in as Recruiter)

1. **Magic search** (`/employer/search`): type a natural-language query, e.g.
   *"final-year student who knows Python and machine learning"*.
   - Talking point: the query is embedded and matched against candidate
     embeddings — semantic search, so "ML" finds "machine learning".
2. **Applicant list** (`/employer/applicants`): sortable table,
   color-coded match scores (green >75%, yellow 50–75%, red <50%),
   graduation-year filter.
3. **Candidate drawer**: click a row → full profile → "Invite to Interview" →
   button disables after sending.
4. **Booth + chat** (`/employer/booth`): company booth page with live chat
   (Supabase Realtime in live mode).

### Act 3 — Admin (log out, log in as Admin)

1. **Live dashboard** (`/admin/dashboard`): animated counters, Top Booths
   leaderboard, applications-over-time chart.
   - Talking point: in live mode this updates in real time via Supabase
     Realtime subscriptions; on disconnect it shows a stale-data banner and
     serves cached data — built for flaky venue wifi.
2. **Slot management** (`/admin/slots`): publish a mentor slot; show that
   end-before-start is rejected.

---

## 3. API-only demo (no frontend)

Interactive docs: **http://127.0.0.1:8000/docs** — every endpoint is runnable
from the browser.

Or curl:

```bash
# Parse a resume
curl -s -X POST http://127.0.0.1:8000/api/parse-resume \
  -F "file=@/path/to/resume.pdf" | python3 -m json.tool

# Semantic candidate search
curl -s -X POST http://127.0.0.1:8000/api/magic-search \
  -H "Content-Type: application/json" \
  -d '{"query": "python machine learning student", "top_n": 3}' | python3 -m json.tool

# Live metrics
curl -s http://127.0.0.1:8000/api/metrics | python3 -m json.tool
```

Note: these unauthenticated calls work **only in mock mode**. In live mode
every `/api/*` route requires `Authorization: Bearer <supabase_access_token>`,
magic-search needs the `recruiter` role, and metrics needs `admin`.

---

## 4. Prove it's tested (optional flex)

```bash
cd Talentbank_hack_V1 && ./venv/bin/python -m pytest -q   # 13 tests
cd frontend && npx jest                                    # 5 tests
```

---

## 5. Live mode (real Supabase + OpenAI)

Only do this if you need to demo real persistence/Realtime. Checklist:

1. Run `Talentbank_hack_V1/supabase/schema.sql` in the Supabase SQL editor
   (tables, pgvector indexes, RPCs, **and RLS policies** — idempotent, safe to
   re-run).
2. Assign roles server-side (RLS locks everything down without them):
   ```js
   supabase.auth.admin.updateUserById(uid, { app_metadata: { role: 'admin' } })
   ```
   Roles live in `app_metadata`, not `user_metadata` — users can edit their
   own `user_metadata`, so it is never trusted for authorization.
3. In `Talentbank_hack_V1/.env`: set `OPENAI_API_KEY`, `SUPABASE_URL`,
   `SUPABASE_SERVICE_KEY`, and `MOCK_MODE=false`.
4. Restart the backend; `curl /health` should now show
   `"openai": true, "supabase": true, "fallback": false`.
5. Log in with a real Supabase account (the demo role buttons bypass real
   auth and won't carry a JWT the backend accepts).

Live mode **fails loud by design**: if OpenAI is down or misconfigured, the
API returns 502/503 rather than silently storing fake embeddings that would
corrupt search results. If something breaks five minutes before you present,
set `MOCK_MODE=true` and demo in mock mode — the flows are identical.

---

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| Frontend up but parsing/search return canned data | Backend not running — the frontend silently falls back to its own mocks. Check terminal 1 / `curl /health`. |
| `Address already in use` on :8000 | A previous uvicorn is alive: `kill $(cat Talentbank_hack_V1/.uvicorn.pid)` or pick another port (then update `fastApiBaseUrl` in `frontend/src/environments/environment.ts`). |
| 401 from `/api/*` in live mode | You're logged in via a demo button, not real Supabase auth — see section 5 step 5. |
| Empty tables / empty dashboard in live mode | Roles not set in `app_metadata` (RLS is working as intended) — see section 5 step 2. |
| 502/503 from parse/embed in live mode | OpenAI key invalid or OpenAI unreachable. Fail-loud is intentional; switch to `MOCK_MODE=true` to keep the demo moving. |
| `pytest` skips the CV parse test | Expected on fresh clones — the sample CV is a real person's PII and isn't committed. Drop any PDF named `Lai Ee Loon CV.pdf` into `Talentbank_hack_V1/` to run it. |
