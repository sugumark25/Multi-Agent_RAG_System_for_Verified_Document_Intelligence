# DocChat AI — frontend V2.1

A complete replacement React/Vite frontend for the **DocChat AI Google-auth V2.1** FastAPI backend. It uses the real API contract, not local demo data. No admin approval, password or email OTP screens. A backend-designated host can manage tasks and see aggregate operational metrics; ordinary users can upload and verify their own documents, chat, inspect citations and update assigned tasks.

## Structure

```text
frontend/
├── .dockerignore
├── .env.example
├── .gitignore
├── README.md
├── Dockerfile
├── nginx.conf
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── public/
│   └── favicon.svg
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── styles.css
│   ├── api/
│   │   └── client.js
│   ├── auth/
│   │   └── AuthContext.jsx
│   ├── components/
│   │   ├── AnalyticsCharts.jsx
│   │   ├── Brand.jsx
│   │   ├── GoogleSignIn.jsx
│   │   ├── RagTrace.jsx
│   │   └── UI.jsx
│   ├── layouts/
│   │   └── AppShell.jsx
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Chat.jsx
│   │   ├── Documents.jsx
│   │   ├── Analytics.jsx
│   │   ├── Tasks.jsx
│   │   └── Host.jsx
│   └── utils/
│       ├── format.js
│       └── useResource.js
└── tests/
    ├── api.test.js
    └── browser-smoke.cjs
```

## Setup (Windows PowerShell)

1. Stop the old frontend dev server. Back up/rename your existing `frontend` as `frontend-old`. Extract this ZIP so that the new `frontend/` is alongside the existing V2.1 `backend/`. Do not delete your backend database, uploaded documents or configuration.
2. Install Node.js 22 LTS (or another compatible maintained Node version at least 20.19).
3. In a PowerShell terminal in the project root:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

4. In another terminal, run your existing FastAPI backend (activate your existing virtual environment as needed):

```powershell
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

Start the backend's required services (Qdrant, and Redis if configured) using your existing Docker Compose setup. Do not replace the backend or add duplicate API routes.

Open `http://localhost:5173`.

### Environment

The supplied `.env.example` contains the public client ID from your earlier Google OAuth configuration. If you regenerated the credentials, replace the ID in both frontend and backend. It is safe for the OAuth client ID to be public; the client secret, JWT secret and Groq key must never be added to the frontend.

```dotenv
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_CLIENT_ID=YOUR_PUBLIC_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com
```

Frontend `VITE_GOOGLE_CLIENT_ID` and backend `GOOGLE_CLIENT_ID` must match. Google Console: Web application client → Authorized JavaScript origins → `http://localhost:5173` (also `http://127.0.0.1:5173` if you use that URL). Use the registered test Google account if OAuth audience testing applies. Backend CORS must include the same origin. The frontend uses Google Identity Services ID-token popup and backend nonce validation, not an OAuth code redirect callback. No email OTP or SMTP is needed for login. SMTP remains optional for host task notification.

### API mapping

| Screen | Method and backend endpoint(s) |
|---|---|
| Sign-in | POST /api/auth/google/challenge → POST /api/auth/google; GET /api/auth/me |
| All pages | GET /api/health |
| Dashboard / analytics | GET /api/analytics/summary, GET /api/documents, GET /api/chat |
| Documents | GET /api/documents; POST /api/documents/upload (multipart `file`); POST /api/documents/{id}/retry; POST /api/documents/{id}/verify-integrity; GET /api/documents/{id}/download; DELETE /api/documents/{id} |
| Chat and evidence | GET /api/chat; GET /api/chat/{id}/messages; POST /api/chat/query; DELETE /api/chat/{id} |
| User/host tasks | GET /api/tasks; PATCH /api/tasks/{id} |
| Host-only tasks | POST /api/tasks; POST /api/tasks/{id}/retry-email; DELETE /api/tasks/{id} |
| Host system | GET /api/host/overview; GET /api/health/services |

The frontend sends the DocChat backend JWT in the Authorization bearer header. It stores the current session in sessionStorage, restores via /me, and removes it on 401/sign-out. Backend authorization remains authoritative. A Host role is assigned by the backend, never by a browser checkbox.

### UI/verification semantics

- Responsive workspace, animated abstract RAG background and pending indicator, charts and document processing status.
- Document mode requires ready PDFs (max 100) and excludes failed file integrity. General mode deliberately sends an empty document ID list.
- RAG graph presents the six LangGraph agent types and renders the actual returned status and measured latency. The chronological expandable trace captures repeated verification/correction executions. No stage is claimed to have run until the backend responds.
- The current backend is synchronous JSON, not streaming; the pending animation is illustrative and not live stage telemetry.
- Verification status, claim counts, citations, excerpts and scores come from the backend. A verifier score is not a guarantee of correctness; PDF integrity checks the stored file hash, not factual claims.
- Graphs display the real aggregate statistics and document statuses; the backend has no analytics time-series endpoint, so no artificial trends are included.
- Frontend page routes are lazy-loaded; no duplicate API service modules or empty registration/admin pages.

### Build and test

```powershell
npm test
npm run build
```

Optional isolated UI smoke test with mocked API and Google callbacks (no external account or LLM usage). Stop Vite first:

```powershell
npx playwright install chromium
npm run test:browser
```

If a Chromium executable already exists: set `$env:CHROMIUM_PATH="C:\path\to\chrome.exe"` before the browser test. The browser test starts its own Vite server. It does **not** test Google's live popup, actual credentials, real document ingestion or Groq/Qdrant.

For deployment run `npm run build`, serve `dist/` with an SPA fallback to index.html, set the production API URL before building, add your HTTPS origin in Google Console and backend CORS. If the earlier Docker Compose configuration expects a Dockerfile, this source package provides one using nginx, plus SPA and /health routing configuration. Pass VITE_GOOGLE_CLIENT_ID and VITE_API_URL as Docker build arguments; Vite reads them at build time, not at container startup.

Security reminder: rotate credentials previously exposed in chat or committed files, and keep backend .env outside version control.
