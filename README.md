# DocChat AI — Multi-Agent RAG System for Verified Document Intelligence

![Version](https://img.shields.io/badge/version-2.1-blue) ![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB) ![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688) ![React](https://img.shields.io/badge/React-frontend-61DAFB) ![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-green)

DocChat AI is a document intelligence platform that combines Retrieval-Augmented Generation (RAG), hybrid search and multi-agent verification to answer questions from uploaded PDFs with traceable source citations. It also supports general AI conversation, Google sign-in, personal analytics and host-managed tasks.

## Features

- Google-only authentication with automatic account creation, nonce validation and expiring JWT sessions.
- PDF upload, SHA-256 deduplication, background ingestion, retry, download, deletion and file integrity verification.
- Hybrid retrieval using Qdrant semantic search, BM25 keyword search, reciprocal rank fusion and deterministic reranking.
- LangGraph agents for query rewriting, retrieval, research, verification, correction and citations.
- Conversation history and context-aware query rewriting.
- GPT-OSS models through Groq's OpenAI-compatible API, with separate lightweight and main model configuration.
- Bounded retries for malformed JSON and empty/incomplete completions; strict Pydantic verification and bounded correction attempts.
- Responsive React interface with animated RAG visualization, evidence excerpts, execution traces, document library and analytics charts.
- Per-user document and conversation isolation; host-only aggregate analytics and task assignment.

## Architecture

```mermaid
flowchart TD
    U[User] --> F[React / Vite frontend]
    F --> A[FastAPI REST API]
    G[Google Identity Services] --> F
    A --> S[(SQLite)]
    A --> R[(Redis cache and rate limits)]
    A --> I[PDF ingestion]
    I --> P[PyPDF extraction and token chunking]
    P --> E[BGE embeddings - 384 dimensions]
    E --> Q[(Qdrant)]
    A --> L[LangGraph RAG pipeline]
    L --> H[Hybrid retrieval]
    Q --> H
    H --> M[Groq GPT-OSS generation and verification]
    M --> A
```

### Multi-agent workflow

```mermaid
flowchart TD
    A[Question and selected ready PDFs] --> B[Query Rewriter]
    B --> C[Hybrid Retriever: BM25 + Qdrant + reranking]
    C --> D{Evidence found?}
    D -- No --> X[Insufficient evidence response]
    D -- Yes --> E[Research Agent]
    E --> F[Verification Agent]
    F --> G{Verified?}
    G -- Yes --> H[Citation Agent]
    G -- No --> J{Correction budget remaining?}
    J -- Yes --> K[Correction Agent]
    K --> F
    J -- No --> H
    H --> Z[Answer with citations and explicit verification status]
```

General chat bypasses document verification and is labeled `not_applicable`. A failed verification must never be presented as verified. If correction fails, the previous draft is retained and the attempt is counted; an answer that remains unverified is explicitly labeled as such.

### Document ingestion

Upload → local PDF storage and metadata → text extraction → token chunking → BGE embeddings → Qdrant indexing → ready status. Only ready, authorized documents are searchable. The current interface reports document status rather than live per-chunk progress.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| Agent orchestration | LangGraph |
| LLM provider | Groq, OpenAI-compatible Python SDK |
| Main / lightweight models | `openai/gpt-oss-120b` / `openai/gpt-oss-20b` |
| Embeddings | Sentence Transformers, `BAAI/bge-small-en-v1.5` (384 dimensions) |
| Retrieval | Qdrant, BM25, reciprocal rank fusion, deterministic reranking |
| PDF processing | PyPDF, tiktoken |
| Persistence | SQLite, SQLAlchemy, Alembic |
| Cache / rate limiting | Redis |
| Authentication | Google Identity Services, JWT |
| Infrastructure | Docker Compose |

## Project structure

```text
DocChat-AI/
├── README.md
├── docker-compose.yml
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── setup_env.py
│   ├── app/
│   │   ├── main.py
│   │   ├── agents/
│   │   │   ├── graph.py
│   │   │   ├── retriever_agent.py
│   │   │   ├── research_agent.py
│   │   │   ├── verifier_agent.py
│   │   │   ├── correction_agent.py
│   │   │   ├── citation_agent.py
│   │   │   └── state.py
│   │   ├── api/
│   │   ├── config/
│   │   ├── database/
│   │   ├── memory/
│   │   ├── rag/
│   │   ├── schemas/
│   │   ├── services/
│   │   │   ├── llm_client.py
│   │   │   └── document_service.py
│   │   └── vectorDB/
│   ├── migrations/
│   └── tests/
└── frontend/
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── api/
    │   ├── auth/
    │   ├── components/
    │   ├── layouts/
    │   ├── pages/
    │   └── utils/
    └── tests/
```

## Installation and local setup (Windows)

### 1. Prerequisites

Install Python (3.12 recommended; existing working 3.10 environment can be retained), Node.js 22 LTS, Docker Desktop with WSL 2, and Git. Obtain a Groq API key and a Google OAuth web client ID. Ensure both model IDs are available to your Groq account.

Place `backend/`, `frontend/` and `docker-compose.yml` together in the project root. Back up existing databases, uploads and environment files before upgrading.

### 2. Backend setup

Run from the project root in CMD:

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate
python -m pip install -r requirements.txt
python setup_env.py
```

For an existing working installation, reuse the virtual environment and `.env`; do not recreate the database. Configure `backend/.env` using the example below.

```dotenv
APP_NAME=DocChat AI
APP_ENV=development
JWT_SECRET=REPLACE_WITH_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
JWT_EXPIRE_MINUTES=60
GOOGLE_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
GOOGLE_NONCE_EXPIRE_SECONDS=300
HOST_EMAIL=YOUR_HOST_GOOGLE_EMAIL
ALLOWED_EMAIL_DOMAINS=
DATABASE_URL=sqlite:///./docchat_v2.db

GROQ_API_KEY=YOUR_NEW_GROQ_API_KEY
GROQ_MODEL=openai/gpt-oss-120b
GROQ_MODEL_MINI=openai/gpt-oss-20b

EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
EMBEDDING_DIM=384
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=
QDRANT_COLLECTION=docchat_chunks_v2
REDIS_URL=redis://localhost:6379/0
UPLOAD_DIR=./uploads
MAX_UPLOAD_MB=25
MAX_PDF_PAGES=500
MAX_CHUNKS=5000
TOP_K=6
MAX_CORRECTIONS=2
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Generate a JWT secret with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Keep the existing database URL and JWT secret for an existing installation unless intentionally migrating or rotating credentials. SMTP settings are optional for task notifications, not login. Never commit real secrets.

### 3. Google sign-in configuration

In [Google Cloud Console](https://console.cloud.google.com/), configure Google Auth Platform branding and audience, create a Web application OAuth client, and add `http://localhost:5173` as an authorized JavaScript origin (also `http://127.0.0.1:5173` if used). Add test users if required by the selected audience/publishing status. Copy the same public client ID to backend and frontend. This implementation uses ID-token sign-in with a backend nonce, not an authorization-code redirect callback. No client secret or email OTP is required by the frontend.

### 4. Start database services

Start Docker Desktop and wait for the engine to run. From the project root:

```cmd
docker info
docker compose up -d qdrant redis
docker compose ps
curl http://localhost:6333/collections
docker compose exec redis redis-cli ping
```

Redis should return `PONG`. The supplied Compose uses Qdrant `v1.14.1` and Redis `7.4-alpine`. MinIO is not required by this release.

### 5. Start FastAPI

In a terminal from the project root:

```cmd
cd backend
.venv\Scripts\activate
python -m uvicorn app.main:app --reload --port 8000
```

Alembic migrations run at startup. Unversioned legacy databases are not supported by the supplied migration; do not delete an existing database to bypass migration errors without a backup.

### 6. Start React frontend

In a separate terminal from the project root:

```cmd
cd frontend
copy .env.example .env
npm ci
```

For an existing installation, retain your existing frontend `.env`. Configure:

```dotenv
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
```

```cmd
npm run dev
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| FastAPI Swagger | http://localhost:8000/docs |
| Backend health | http://localhost:8000/api/health |
| Qdrant dashboard | http://localhost:6333/dashboard |
| Redis | localhost:6379 |

## Usage

Sign in with Google, upload a readable PDF, wait until its status is Ready, select one or more documents in Chat, and ask a question. Inspect the returned citations, source excerpts and agent trace. General mode is available for questions unrelated to uploaded PDFs. The configured host can assign tasks and view aggregate operational metrics without accessing other users' private documents or chats.

## API overview

Protected endpoints require the DocChat bearer JWT.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/google/challenge` | Obtain sign-in nonce |
| POST | `/api/auth/google` | Authenticate Google ID token |
| GET | `/api/auth/me` | Current user |
| GET | `/api/health` | Basic API health |
| GET | `/api/health/services` | Host dependency diagnostics |
| POST | `/api/documents/upload` | Upload PDF (multipart `file`) |
| GET | `/api/documents` | List own documents |
| GET | `/api/documents/{id}` | Document status |
| POST | `/api/documents/{id}/retry` | Retry failed ingestion |
| POST | `/api/documents/{id}/verify-integrity` | Verify file hash |
| GET | `/api/documents/{id}/download` | Download PDF |
| DELETE | `/api/documents/{id}` | Delete document |
| POST | `/api/chat/query` | Submit question |
| GET | `/api/chat` | Conversation list |
| GET | `/api/chat/{id}/messages` | Conversation messages |
| DELETE | `/api/chat/{id}` | Delete conversation |
| GET | `/api/analytics/summary` | Personal analytics |
| GET | `/api/host/overview` | Host aggregate overview |
| GET / POST | `/api/tasks` | List / assign tasks (assignment host-only) |
| PATCH / DELETE | `/api/tasks/{id}` | Update / delete task (authorization enforced) |
| POST | `/api/tasks/{id}/retry-email` | Host notification retry |

Example document query:

```json
{
  "question": "What are the future scopes and limitations of the proposed system?",
  "document_ids": ["your-ready-document-id"],
  "mode": "document"
}
```

The response includes answer, citations, verification status, confidence, claim counts and agent trace. Verification scores are model-reported estimates, not calibrated probabilities of accuracy. File integrity verification checks the stored PDF hash, not the truth of its contents.

## Reliability updates

The December 2026 local troubleshooting update replaces the unavailable Llama model configuration with GPT-OSS model IDs, adds completion-token budgeting and low reasoning effort for GPT-OSS, retries malformed JSON and empty/incomplete text, records finish reasons, handles verifier API errors, preserves the previous draft when correction fails, and logs pipeline exceptions. Apply these updates in `llm_client.py`, `verifier_agent.py`, `correction_agent.py` and `graph.py` when upgrading from the original ZIP. The README describes the locally updated version; the original ZIP does not automatically contain those patches.

## Troubleshooting

| Symptom | Action |
|---|---|
| Docker named pipe / Linux engine unavailable | Start Docker Desktop; check `docker info`, `docker desktop status` and WSL |
| Qdrant WinError 10061 | Start Qdrant and verify port 6333 and `QDRANT_URL` |
| Redis unavailable | Start Redis and check `redis-cli ping` |
| PDF remains Processing / 0 pages and chunks | Check backend logs, model download, CPU usage and Qdrant points; counts update after ingestion |
| Groq 404 model not found | Verify available model IDs in Groq Console and update both model settings |
| Groq 400 JSON validation failed | Use the updated JSON helper, adequate completion budget and strict verifier schema |
| Correction produced no answer | Use updated text helper with bounded retry and finish-reason logging; preserve unverified status on failure |
| Hugging Face unauthenticated warning | Public model download can work without a token; configure one securely if needed for download limits |
| Google sign-in fails | Check matching client IDs, authorized origin, audience/test users and CORS |

After changing backend configuration, restart Uvicorn. Changing the generation model alone does not require re-embedding ready PDFs. Avoid deleting Docker volumes to troubleshoot connectivity.

## Testing

Backend (from `backend/`):

```cmd
python -m pytest -q
python -m compileall -q app tests migrations
```

Frontend (from `frontend/`):

```cmd
npm test
npm run build
```

Optional browser smoke test: `npx playwright install chromium` followed by `npm run test:browser`. Mocked tests do not establish live provider availability. Smoke-test Google sign-in, ingestion, document and general chat, citation validation, correction failure handling and user isolation against the configured services.

## Limitations

- Extractable-text PDFs only; scanned/image-only PDFs need external OCR.
- First model loading and CPU embeddings may be slow; ingestion is single-process background work rather than a durable distributed queue.
- The current API returns synchronous JSON for chat; frontend pending animations are not live agent telemetry.
- Retrieval and LLM verification can miss evidence or make mistakes; citations do not guarantee factual correctness.
- Groq availability, quotas and model changes affect generation; retrieved excerpts are sent to the external provider.
- SQLite and process-local fallback behavior limit multi-worker scaling. The original graph fallback may discard partial execution traces on unexpected failures.

## Future enhancements

- Durable ingestion queue with progress events, recovery and cancellation.
- Model warm-up, GPU acceleration and measured batch optimization.
- OCR and support for additional document formats.
- Streaming chat and real-time agent execution events.
- Structured provider outputs with explicit JSON schemas and improved claim-level evidence evaluation.
- Better retrieval evaluation, benchmark datasets, multilingual support and optional advanced retrieval strategies.
- PostgreSQL migration, scalable workers, monitoring and deployment automation.

## Security and deployment

Use HTTPS, restricted CORS, managed secrets, provider rate limits and backups for production. Do not commit `.env`, API keys, JWT secrets, private PDFs or database files. Rotate previously exposed credentials. Use only documents authorized for external LLM processing. Preserve Docker volumes and back up SQLite and uploads. The supplied Compose runs backend, Qdrant and Redis; deploy the frontend separately with `npm run build` and an SPA fallback, or configure its supplied Dockerfile with the public Vite build arguments. Set production origins and API URL before building.

## Author

**Sugumar K** — [GitHub](https://github.com/sugumark25)

Project: Multi-Agent RAG System for Verified Document Intelligence (DocChat AI).

---

Development status: local operation reported working after the model and agent fixes. No independently measured accuracy, latency or production-readiness claims are made.
