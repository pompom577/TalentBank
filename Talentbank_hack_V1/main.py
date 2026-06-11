from __future__ import annotations

import hashlib
import io
import json
import logging
import math
import os
import re
from pathlib import Path
from typing import Any
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    import pdfplumber
except ImportError:  # pragma: no cover - dependency guard
    pdfplumber = None

try:
    from pypdf import PdfReader
except ImportError:  # pragma: no cover - dependency guard
    PdfReader = None

try:
    from openai import OpenAI
except ImportError:  # pragma: no cover - dependency guard
    OpenAI = None

try:
    from supabase import Client, create_client
except ImportError:  # pragma: no cover - dependency guard
    Client = None
    create_client = None


load_dotenv()

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("talentbank")

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
EMBEDDING_DIMENSIONS = 1536
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # mirrors the 5MB client-side limit
DEFAULT_CORS_ORIGINS = [
    "http://localhost:4200",
    "http://127.0.0.1:4200",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def _csv_env(name: str, default: list[str]) -> list[str]:
    raw = os.getenv(name)
    if not raw:
        return default
    return [item.strip() for item in raw.split(",") if item.strip()]


class Settings(BaseModel):
    openai_api_key: str | None = os.getenv("OPENAI_API_KEY")
    supabase_url: str | None = os.getenv("SUPABASE_URL")
    supabase_service_key: str | None = os.getenv("SUPABASE_SERVICE_KEY")
    cors_origins: list[str] = _csv_env("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    # Default true: the service is demo-first and must work without keys.
    # An explicit MOCK_MODE=false means real mode — fail loud, never fake data.
    mock_mode: bool = os.getenv("MOCK_MODE", "true").lower() in {"1", "true", "yes"}


settings = Settings()


def _json_file(path: Path, fallback: Any) -> Any:
    if not path.exists():
        return fallback
    return json.loads(path.read_text(encoding="utf-8"))


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    numerator = sum(x * y for x, y in zip(a, b))
    denominator = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    if denominator == 0:
        return 0.0
    return numerator / denominator


def _deterministic_embedding(text: str, dimensions: int = EMBEDDING_DIMENSIONS) -> list[float]:
    """Tiny local embedding fallback for demos without OpenAI keys."""
    vector = [0.0] * dimensions
    tokens = re.findall(r"[a-zA-Z0-9+#.]+", text.lower())
    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        index = int.from_bytes(digest[:4], "big") % dimensions
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vector[index] += sign
    norm = math.sqrt(sum(value * value for value in vector)) or 1.0
    return [round(value / norm, 6) for value in vector]


class ResumeData(BaseModel):
    name: str = ""
    skills: list[str] = Field(default_factory=list)
    university: str = ""
    graduation_year: int | None = None
    projects: str = ""


class JobIn(BaseModel):
    id: str | None = None
    company_id: str
    title: str
    description: str = Field(min_length=1)
    required_skills: list[str] = Field(default_factory=list)


class CandidateEmbeddingIn(BaseModel):
    candidate_id: str
    resume_text: str = Field(min_length=1)
    name: str | None = None
    skills: list[str] = Field(default_factory=list)
    university: str | None = None
    graduation_year: int | None = None
    projects: str | None = None
    resume_url: str | None = None


class MagicSearchIn(BaseModel):
    query: str = Field(min_length=1)
    top_n: int = Field(default=5, ge=1, le=25)


class MatchJobsIn(BaseModel):
    candidate_id: str
    top_n: int = Field(default=10, ge=1, le=25)


class MemoryStore:
    def __init__(self) -> None:
        self.jobs = _json_file(DATA_DIR / "mock_jobs.json", [])
        self.candidates = _json_file(DATA_DIR / "mock_candidates.json", [])
        self.metrics = _json_file(DATA_DIR / "mock_metrics.json", {})
        for job in self.jobs:
            job.setdefault("id", str(uuid4()))
            job.setdefault("embedding", _deterministic_embedding(_job_text(job)))
        for candidate in self.candidates:
            candidate.setdefault("id", str(uuid4()))
            candidate.setdefault("candidate_id", candidate["id"])
            candidate.setdefault("embedding", _deterministic_embedding(_candidate_text(candidate)))

    def upsert_job(self, row: dict[str, Any]) -> dict[str, Any]:
        existing = next((item for item in self.jobs if item.get("id") == row["id"]), None)
        if existing:
            existing.update(row)
            return existing
        self.jobs.append(row)
        return row

    def upsert_candidate(self, row: dict[str, Any]) -> dict[str, Any]:
        existing = next(
            (
                item
                for item in self.candidates
                if item.get("id") == row["id"] or item.get("candidate_id") == row["id"]
            ),
            None,
        )
        if existing:
            existing.update(row)
            return existing
        self.candidates.append(row)
        return row

    def rank_candidates(self, query_embedding: list[float], top_n: int) -> list[dict[str, Any]]:
        ranked = []
        for candidate in self.candidates:
            score = _cosine_similarity(query_embedding, candidate["embedding"])
            public = {key: value for key, value in candidate.items() if key != "embedding"}
            public["match_score"] = round(max(score, 0.0), 4)
            ranked.append(public)
        return sorted(ranked, key=lambda item: item["match_score"], reverse=True)[:top_n]

    def rank_jobs(self, candidate_id: str, top_n: int) -> list[dict[str, Any]]:
        candidate = next(
            (
                item
                for item in self.candidates
                if item.get("id") == candidate_id or item.get("candidate_id") == candidate_id
            ),
            None,
        )
        if not candidate:
            return []
        ranked = []
        for job in self.jobs:
            score = _cosine_similarity(candidate["embedding"], job["embedding"])
            public = {key: value for key, value in job.items() if key != "embedding"}
            public["match_score"] = round(max(score, 0.0), 4)
            ranked.append(public)
        return sorted(ranked, key=lambda item: item["match_score"], reverse=True)[:top_n]


def _job_text(job: dict[str, Any]) -> str:
    skills = " ".join(job.get("required_skills") or [])
    return f"{job.get('title', '')}\n{job.get('description', '')}\n{skills}"


def _candidate_text(candidate: dict[str, Any]) -> str:
    skills = " ".join(candidate.get("skills") or [])
    return (
        f"{candidate.get('name', '')}\n{candidate.get('university', '')}\n"
        f"{candidate.get('projects', '')}\n{skills}"
    )


store = MemoryStore()
openai_client = (
    OpenAI(api_key=settings.openai_api_key, timeout=30, max_retries=1)
    if OpenAI and settings.openai_api_key
    else None
)
supabase: Client | None = (
    create_client(settings.supabase_url, settings.supabase_service_key)
    if create_client and settings.supabase_url and settings.supabase_service_key
    else None
)

app = FastAPI(
    title="TalentBank AI Backend",
    description="Person A FastAPI service for resume parsing, embeddings, vector search, and metrics.",
    version="1.0.0",
)
logger.info(
    "Starting in %s mode (openai=%s, supabase=%s)",
    "mock" if settings.mock_mode else "real",
    bool(openai_client),
    supabase is not None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def extract_pdf_text(file_bytes: bytes) -> str:
    if not file_bytes:
        raise HTTPException(status_code=422, detail="Empty upload body")

    text_parts: list[str] = []
    if pdfplumber:
        try:
            with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
                for page in pdf.pages:
                    text_parts.append(page.extract_text() or "")
        except Exception:
            text_parts = []

    if not "".join(text_parts).strip() and PdfReader:
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            text_parts = [page.extract_text() or "" for page in reader.pages]
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"Could not extract PDF text: {exc}") from exc

    text = "\n".join(part for part in text_parts if part).strip()
    if not text:
        raise HTTPException(status_code=422, detail="PDF has no extractable text")
    return text


async def parse_resume_with_ai(raw_text: str) -> ResumeData:
    if not openai_client:
        if not settings.mock_mode:
            raise HTTPException(status_code=503, detail="OPENAI_API_KEY is not configured and MOCK_MODE is false")
        return heuristic_resume_parse(raw_text)

    prompt = (
        "Extract candidate profile fields from this resume. Return only JSON with keys: "
        "name, skills, university, graduation_year, projects. Missing strings must be empty, "
        "missing lists empty, and missing graduation_year null.\n\n"
        f"{raw_text[:10000]}"
    )
    try:
        # The OpenAI client is sync; run it in the threadpool so a slow parse
        # doesn't block every other request on the event loop.
        response = await run_in_threadpool(
            lambda: openai_client.chat.completions.create(
                model=os.getenv("OPENAI_PARSE_MODEL", "gpt-4o-mini"),
                messages=[
                    {"role": "system", "content": "You are a precise HR resume parser."},
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0,
            )
        )
        content = response.choices[0].message.content or "{}"
        return ResumeData.model_validate_json(content)
    except Exception as exc:
        if not settings.mock_mode:
            raise HTTPException(status_code=502, detail=f"OpenAI resume parsing failed: {exc}") from exc
        logger.warning("OpenAI resume parse failed, using heuristic fallback: %s", exc)
        return heuristic_resume_parse(raw_text)


def heuristic_resume_parse(raw_text: str) -> ResumeData:
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    name = lines[0] if lines else ""

    university = ""
    university_pattern = re.compile(r"(university|college|institut|polytechnic|monash|taylor|sunway)", re.I)
    for line in lines:
        if university_pattern.search(line):
            university = line[:120]
            break

    year_match = re.search(r"\b(20[2-4]\d)\b", raw_text)
    skills_vocab = [
        "python",
        "java",
        "javascript",
        "typescript",
        "angular",
        "react",
        "fastapi",
        "sql",
        "postgresql",
        "supabase",
        "machine learning",
        "data analysis",
        "excel",
        "power bi",
        "aws",
        "docker",
        "git",
        "nlp",
        "computer vision",
        "figma",
    ]
    lowered = raw_text.lower()
    skills = sorted({skill.title() if len(skill) > 3 else skill.upper() for skill in skills_vocab if skill in lowered})

    project_lines = [
        line
        for line in lines
        if re.search(r"(project|built|developed|created|implemented|hackathon)", line, re.I)
    ]
    return ResumeData(
        name=name,
        skills=skills,
        university=university,
        graduation_year=int(year_match.group(1)) if year_match else None,
        projects=" ".join(project_lines[:4])[:1000],
    )


def create_embedding(text: str) -> list[float]:
    if not text.strip():
        raise HTTPException(status_code=422, detail="Text for embedding cannot be empty")

    # The deterministic fallback lives in a different vector space than OpenAI
    # embeddings. Storing one alongside real embeddings silently corrupts every
    # future search for that row, so outside mock mode we fail instead.
    if openai_client:
        try:
            response = openai_client.embeddings.create(
                model=os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small"),
                input=text,
            )
            return response.data[0].embedding
        except Exception as exc:
            if not settings.mock_mode:
                raise HTTPException(status_code=502, detail=f"OpenAI embedding request failed: {exc}") from exc
            logger.warning("OpenAI embedding failed, using deterministic fallback: %s", exc)
    elif not settings.mock_mode:
        raise HTTPException(status_code=503, detail="OPENAI_API_KEY is not configured and MOCK_MODE is false")
    return _deterministic_embedding(text)


def supabase_enabled() -> bool:
    return supabase is not None and not settings.mock_mode


def get_current_user(authorization: str | None = Header(default=None)) -> Any | None:
    """Validate the caller's Supabase JWT. Skipped entirely in mock/demo mode.

    Roles are read from app_metadata, never user_metadata, because users can
    edit their own user_metadata via supabase.auth.updateUser().
    """
    if not supabase_enabled():
        return None
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        user = supabase.auth.get_user(token).user
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired token") from exc
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


def _user_role(user: Any | None) -> str:
    if user is None:
        return ""
    return (user.app_metadata or {}).get("role") or ""


def require_role(*roles: str):
    def checker(user: Any | None = Depends(get_current_user)) -> Any | None:
        if user is not None and _user_role(user) not in roles:
            raise HTTPException(status_code=403, detail="Insufficient role")
        return user

    return checker


def _assert_candidate_owner(candidate_id: str, user: Any | None) -> None:
    """Block writes to a candidate row owned by a different auth user."""
    if user is None or _user_role(user) == "admin":
        return
    result = supabase.table("candidates").select("user_id").eq("id", candidate_id).limit(1).execute()
    existing = result.data[0] if result.data else None
    if existing and existing.get("user_id") and existing["user_id"] != user.id:
        raise HTTPException(status_code=403, detail="Candidate belongs to another user")


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "openai": bool(openai_client),
        "supabase": supabase_enabled(),
        "fallback": not supabase_enabled() or not openai_client,
    }


@app.post("/api/parse-resume", response_model=ResumeData)
async def parse_resume(
    file: UploadFile = File(...),
    user: Any | None = Depends(get_current_user),
) -> ResumeData:
    is_pdf = file.content_type == "application/pdf" or (file.filename or "").lower().endswith(".pdf")
    if not is_pdf:
        raise HTTPException(status_code=422, detail="Upload must be a PDF")
    file_bytes = await file.read()
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="PDF exceeds the 5MB upload limit")
    # PDF extraction is CPU-bound; keep it off the event loop.
    raw_text = await run_in_threadpool(extract_pdf_text, file_bytes)
    return await parse_resume_with_ai(raw_text)


@app.post("/api/embed-job")
def embed_job(
    payload: JobIn,
    user: Any | None = Depends(require_role("recruiter", "admin")),
) -> dict[str, Any]:
    job_id = payload.id or str(uuid4())
    embedding = create_embedding(f"{payload.title}\n{payload.description}\n{' '.join(payload.required_skills)}")
    row = payload.model_dump()
    row["id"] = job_id
    row["embedding"] = embedding

    if supabase_enabled():
        result = supabase.table("jobs").upsert(row).execute()
        data = result.data[0] if result.data else row
    else:
        data = store.upsert_job(row)
    return {"ok": True, "job_id": job_id, "mock": not supabase_enabled(), "job": _without_embedding(data)}


@app.post("/api/embed-candidate")
def embed_candidate(
    payload: CandidateEmbeddingIn,
    user: Any | None = Depends(get_current_user),
) -> dict[str, Any]:
    if supabase_enabled():
        _assert_candidate_owner(payload.candidate_id, user)
    embedding = create_embedding(payload.resume_text)
    row = {
        "id": payload.candidate_id,
        "candidate_id": payload.candidate_id,
        "name": payload.name or "",
        "skills": payload.skills,
        "university": payload.university or "",
        "graduation_year": payload.graduation_year,
        "projects": payload.projects or "",
        "resume_url": payload.resume_url,
        "embedding": embedding,
    }
    if user is not None and _user_role(user) != "admin":
        row["user_id"] = user.id

    if supabase_enabled():
        result = supabase.table("candidates").upsert(row).execute()
        data = result.data[0] if result.data else row
    else:
        data = store.upsert_candidate(row)
    return {
        "ok": True,
        "candidate_id": payload.candidate_id,
        "mock": not supabase_enabled(),
        "candidate": _without_embedding(data),
    }


@app.post("/api/magic-search")
def magic_search(
    payload: MagicSearchIn,
    user: Any | None = Depends(require_role("recruiter", "admin")),
) -> dict[str, Any]:
    query = payload.query.strip()
    if not query:
        raise HTTPException(status_code=422, detail="Query cannot be empty")
    query_embedding = create_embedding(query)

    if supabase_enabled():
        result = supabase.rpc(
            "match_candidates",
            {"query_embedding": query_embedding, "match_count": payload.top_n},
        ).execute()
        candidates = result.data or []
    else:
        candidates = store.rank_candidates(query_embedding, payload.top_n)
    return {"query": query, "mock": not supabase_enabled(), "results": candidates}


@app.post("/api/match-jobs")
def match_jobs(
    payload: MatchJobsIn,
    user: Any | None = Depends(get_current_user),
) -> dict[str, Any]:
    if supabase_enabled():
        result = supabase.rpc(
            "match_jobs",
            {"target_candidate_id": payload.candidate_id, "match_count": payload.top_n},
        ).execute()
        jobs = result.data or []
    else:
        jobs = store.rank_jobs(payload.candidate_id, payload.top_n)
    return {"candidate_id": payload.candidate_id, "mock": not supabase_enabled(), "results": jobs}


@app.get("/api/metrics")
def metrics(user: Any | None = Depends(require_role("admin"))) -> dict[str, Any]:
    if supabase_enabled():
        result = supabase.rpc("get_live_metrics").execute()
        data = result.data
        if isinstance(data, list) and data:
            data = data[0]
    else:
        data = store.metrics
    return {"mock": not supabase_enabled(), "metrics": data}


def _without_embedding(row: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in row.items() if key != "embedding"}
