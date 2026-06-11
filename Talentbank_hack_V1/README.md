# TalentBank AI Backend - Person A

FastAPI backend for the AI layer: resume parsing, OpenAI embeddings, Supabase vector search RPCs, magic search, and live metrics fallback.

## Run

macOS / Linux:

```bash
./venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
./venv/bin/python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Windows:

```powershell
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Docker:

```bash
docker build -t talentbank-api .
docker run --env-file .env -p 8000:8000 talentbank-api
```

Open:

- API docs: http://127.0.0.1:8000/docs
- Health: http://127.0.0.1:8000/health

The service works without keys in mock mode (the default). Add `OPENAI_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_KEY` to `.env`, then set `MOCK_MODE=false` for the full Supabase/OpenAI flow.

With `MOCK_MODE=false` the service fails loud instead of faking data: OpenAI errors return 502/503 (no deterministic-embedding or heuristic-parse fallback), and every `/api/*` route requires a Supabase JWT (`Authorization: Bearer <access_token>`). Roles come from auth `app_metadata.role` (never `user_metadata`, which users can edit themselves): `/api/embed-job` and `/api/magic-search` need `recruiter` or `admin`, `/api/metrics` needs `admin`, and `/api/embed-candidate` only writes rows owned by the caller. Set roles server-side, e.g. `supabase.auth.admin.updateUserById(uid, { app_metadata: { role: 'recruiter' } })`.

## Endpoints

- `POST /api/parse-resume` - multipart PDF upload, returns `name`, `skills`, `university`, `graduation_year`, `projects`.
- `POST /api/embed-job` - creates embedding and upserts a job.
- `POST /api/embed-candidate` - creates embedding and upserts a candidate.
- `POST /api/magic-search` - natural-language candidate search.
- `POST /api/match-jobs` - backend helper mirroring the Supabase `match_jobs` RPC for demos.
- `GET /api/metrics` - live metrics via Supabase RPC or mock fallback.

## Supabase

Run `supabase/schema.sql` in the Supabase SQL editor. It creates pgvector tables and the required RPCs:

- `match_jobs(target_candidate_id uuid, match_count int)`
- `match_candidates(query_embedding vector(1536), match_count int)`
- `get_live_metrics()`

## Tests

```powershell
.\venv\Scripts\python.exe -m pytest -q
```
