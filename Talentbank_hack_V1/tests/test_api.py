from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import main
from main import app


client = TestClient(app)
ROOT = Path(__file__).resolve().parents[1]


class _FakeSupabase:
    """Stands in for a configured Supabase client so auth enforcement kicks in."""

    def __init__(self, role: str) -> None:
        user = SimpleNamespace(id="user-1", app_metadata={"role": role})
        self.auth = SimpleNamespace(get_user=lambda token: SimpleNamespace(user=user))


def _enable_supabase(monkeypatch, role: str = "candidate") -> None:
    monkeypatch.setattr(main.settings, "mock_mode", False)
    monkeypatch.setattr(main, "supabase", _FakeSupabase(role))


def test_health_uses_fallback_without_external_services():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["fallback"] is True


def test_parse_resume_rejects_non_pdf():
    response = client.post(
        "/api/parse-resume",
        files={"file": ("resume.txt", b"not a pdf", "text/plain")},
    )

    assert response.status_code == 422


def test_parse_resume_accepts_existing_pdf():
    pdf_path = ROOT / "Lai Ee Loon CV.pdf"
    if not pdf_path.exists():
        # The sample CV is a real person's data and is excluded from git.
        pytest.skip("sample CV not present in this checkout")
    response = client.post(
        "/api/parse-resume",
        files={"file": (pdf_path.name, pdf_path.read_bytes(), "application/pdf")},
    )

    assert response.status_code == 200
    data = response.json()
    assert set(data) == {"name", "skills", "university", "graduation_year", "projects"}
    assert isinstance(data["skills"], list)


def test_magic_search_returns_ranked_candidates():
    response = client.post("/api/magic-search", json={"query": "python machine learning", "top_n": 3})

    assert response.status_code == 200
    data = response.json()
    assert data["mock"] is True
    assert len(data["results"]) == 3
    assert data["results"][0]["match_score"] >= data["results"][-1]["match_score"]


def test_embed_candidate_then_match_jobs():
    candidate_id = "aaaaaaaa-0000-0000-0000-000000009999"
    embed_response = client.post(
        "/api/embed-candidate",
        json={
            "candidate_id": candidate_id,
            "resume_text": "Python FastAPI PostgreSQL backend engineer",
            "name": "Demo Candidate",
            "skills": ["Python", "FastAPI", "PostgreSQL"],
        },
    )
    assert embed_response.status_code == 200

    match_response = client.post("/api/match-jobs", json={"candidate_id": candidate_id, "top_n": 5})
    assert match_response.status_code == 200
    assert len(match_response.json()["results"]) == 5


class _FailingOpenAI:
    """OpenAI client whose every call fails, to exercise fallback gating."""

    def __init__(self) -> None:
        def boom(**kwargs):
            raise RuntimeError("openai down")

        self.embeddings = SimpleNamespace(create=boom)
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=boom))


def test_real_mode_rejects_embedding_without_openai(monkeypatch):
    # A deterministic fallback embedding stored next to real OpenAI embeddings
    # would silently corrupt every future search for that candidate. In real
    # mode the request must fail instead, and nothing must be stored.
    monkeypatch.setattr(main.settings, "mock_mode", False)

    response = client.post(
        "/api/embed-candidate",
        json={"candidate_id": "cccccccc-0000-0000-0000-000000000001", "resume_text": "Python"},
    )

    assert response.status_code == 503
    assert all(c.get("candidate_id") != "cccccccc-0000-0000-0000-000000000001" for c in main.store.candidates)


def test_real_mode_surfaces_openai_failure(monkeypatch):
    monkeypatch.setattr(main.settings, "mock_mode", False)
    monkeypatch.setattr(main, "openai_client", _FailingOpenAI())

    response = client.post(
        "/api/embed-candidate",
        json={"candidate_id": "cccccccc-0000-0000-0000-000000000002", "resume_text": "Python"},
    )

    assert response.status_code == 502


def test_mock_mode_falls_back_when_openai_fails(monkeypatch):
    monkeypatch.setattr(main.settings, "mock_mode", True)
    monkeypatch.setattr(main, "openai_client", _FailingOpenAI())

    response = client.post(
        "/api/embed-candidate",
        json={"candidate_id": "cccccccc-0000-0000-0000-000000000003", "resume_text": "Python"},
    )

    assert response.status_code == 200
    assert response.json()["mock"] is True


def test_parse_resume_rejects_oversized_pdf():
    # The 5MB cap existed only client-side; the API must enforce it too.
    blob = b"%PDF-1.4 " + b"0" * (5 * 1024 * 1024 + 1)
    response = client.post(
        "/api/parse-resume",
        files={"file": ("big.pdf", blob, "application/pdf")},
    )

    assert response.status_code == 413


def test_api_rejects_missing_token_when_supabase_enabled(monkeypatch):
    # Without this gate, anyone on the network could overwrite candidate
    # profiles or scrape the candidate database in production.
    _enable_supabase(monkeypatch)

    response = client.post("/api/magic-search", json={"query": "python"})

    assert response.status_code == 401


def test_magic_search_is_recruiter_only_when_supabase_enabled(monkeypatch):
    # Candidates must not be able to scrape other candidates' profiles.
    _enable_supabase(monkeypatch, role="candidate")

    response = client.post(
        "/api/magic-search",
        json={"query": "python"},
        headers={"Authorization": "Bearer some-token"},
    )

    assert response.status_code == 403


def test_metrics_is_admin_only_when_supabase_enabled(monkeypatch):
    _enable_supabase(monkeypatch, role="recruiter")

    response = client.get("/api/metrics", headers={"Authorization": "Bearer some-token"})

    assert response.status_code == 403


def test_metrics_shape():
    # Must match the frontend LiveMetrics interface (shared/models/models.ts)
    # and the get_live_metrics() RPC — mock and real mode return one contract.
    response = client.get("/api/metrics")

    assert response.status_code == 200
    metrics = response.json()["metrics"]
    assert {
        "total_logins",
        "resumes_parsed",
        "active_sessions",
        "mentor_bookings",
        "top_booths",
        "applications_over_time",
    } <= set(metrics)
    assert all({"booth_id", "company", "visits"} <= set(b) for b in metrics["top_booths"])
    assert all({"hour", "count"} <= set(h) for h in metrics["applications_over_time"])
