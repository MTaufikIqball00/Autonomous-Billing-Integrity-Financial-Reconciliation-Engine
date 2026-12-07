# Agentic Billing Integrity & Financial Reconciliation (ABIFR)

Evidence-driven enterprise financial reconciliation platform built with **Rust (Axum + Tokio + SQLx + `rust_decimal`)**, **PostgreSQL**, a scoped **Python Document Intelligence worker (PyMuPDF + RapidOCR PP-OCRv4)**, and a **Next.js 15 + Tailwind CSS** operations dashboard.

🇮🇩 Versi Bahasa Indonesia: [README.md](README.md)

## Architecture Summary
- **`backend/` (Primary Backend — Rust)**: Owns RBAC (`admin`, `reviewer`, `analyst`, `auditor`), `HttpOnly` cookie + `X-CSRF-Token` sessions (`user_sessions`), immutable SHA-256 content-addressed document storage, deterministic decimal financial normalization (`rust_decimal`), 12-stage (A–L) contract/PO/invoice/payment reconciliation with optional **Verified FX Rates** (zero fabricated rates), **Dual-Approval Matrix** for critical/high-variance findings, sanitized optional **Alert Webhooks**, batch multi-file upload + `/processing-jobs` + `/system/metrics`, CSV/XLSX/PDF audit reports, and CSV/JSON audit log export.
- **`backend/src/bin/pg_manager.rs`**: Isolated portable PostgreSQL cluster manager bound strictly to `127.0.0.1:14543` with SHA-256 download verification (or external PostgreSQL via `DATABASE_URL`).
- **`doc-intel/` (Internal Python Worker — No FastAPI)**: Scoped strictly to multimodal extraction (digital/hybrid/scanned PDF, PNG, JPEG, TIFF, DOCX, XLSX, CSV), bounding-box provenance, RapidOCR PP-OCRv4, configurable `DOC_INTEL_MAX_PAGES`, fail-closed `hmac.compare_digest` internal auth, prompt-injection scanning, and gated VLM providers (`local_deterministic` default; opt-in `openai`/`gemini` multimodal page images with PII redaction).
- **`frontend/` (Next.js 15.5.29 + Tailwind CSS)**: 14-module operations dashboard with lazy per-tab pagination, strict HTTP security headers (`CSP`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`), Document Evidence Viewer + Entity Materialization Bridge, Verified FX management, Audit Log export, and **Interactive Demo Mode** (`[DEMO MODE — SYNTHETIC DATA]`).
- **Production Packaging & Operations**: Multi-stage Dockerfiles + [`docker-compose.yml`](docker-compose.yml) (Postgres 16, Redis, Doc-Intel, Rust Backend, Next.js standalone) and SHA-256-verified backup/restore scripts ([`scripts/backup.ps1`](scripts/backup.ps1), [`scripts/backup.sh`](scripts/backup.sh)).

## Isolated Ports (Verified Conflict-Free)
See [docs/PORTS.md](docs/PORTS.md). Defaults:
- Frontend UI: `http://127.0.0.1:14300` (`FRONTEND_PORT`)
- Rust Backend API: `http://127.0.0.1:14800` (`BACKEND_PORT`)
- Python Doc-Intel: `http://127.0.0.1:14900` (`DOC_INTEL_PORT`, internal)
- Managed PostgreSQL: `127.0.0.1:14543` (`POSTGRES_PORT`, internal)
- Redis (Optional): `127.0.0.1:14637` (`REDIS_PORT`, internal)

## Quick Start (Windows PowerShell & Docker)
```powershell
# Isolated local launcher (auto-generates .env on first run)
powershell -ExecutionPolicy Bypass -File .\scripts\launch.ps1 -Detached
powershell -ExecutionPolicy Bypass -File .\scripts\stop.ps1

# Coordinated backup / restore (PostgreSQL dump + immutable blobs + SHA-256 manifest)
powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1 -Action backup -OutDir .\backups

# Or orchestrate containers via Docker Compose
docker compose up --build
```

## Automated Verification Suites
```powershell
# 1. Rust clippy, 15 unit tests & live Postgres HTTP integration test
cd backend; cargo clippy --all-targets -- -D warnings
cargo test --test comprehensive_tests
cargo test --test http_integration_tests -- --nocapture

# 2. Python document intelligence, OCR, multimodal & batch tests (12 tests)
.\doc-intel\.venv\Scripts\python.exe -m pytest doc-intel\tests -v

# 3. Frontend TypeScript, Vitest (6 tests), Next.js build & Playwright browser E2E
cd frontend; npm run typecheck; npm test; npm run build; npm run test:e2e

# 4. Live end-to-end integration test against running launcher stack
.\doc-intel\.venv\Scripts\python.exe scripts\verify_e2e.py
```

## Documentation & License
- [Architecture & Technical Decisions](docs/ARCHITECTURE.md)
- [Tailwind CSS UI Audit](docs/TAILWIND_UI_AUDIT.md)
- [Port Allocation](docs/PORTS.md)
- **License**: Licensed under the [Apache License 2.0](LICENSE) (`Apache-2.0`).
