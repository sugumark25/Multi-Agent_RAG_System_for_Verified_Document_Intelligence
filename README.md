# DocChat AI: Multi-Agent RAG System for Verified Document Intelligence

DocChat AI is an advanced, production-grade **Retrieval-Augmented Generation (RAG)** system powered by **multi-agent LangGraph orchestration** and **conversational memory**. It ensures high-fidelity answers by dynamically fact-checking, verifying, and correcting LLM responses against primary source documents, preventing hallucinations.

---

## 🌟 Core Features

### 1. History-Aware Multi-Agent Orchestration
The core RAG engine uses a structured state machine with conversation memory. It compiles 8 specialized nodes:
- **History Loader**: Fetches the conversation messages from the active memory store.
- **Query Rewriter**: Contextually reformulates queries (e.g., "Who invented it?") into standalone, RAG-ready search queries (e.g., "Who invented the Transformer?").
- **Retriever Agent**: Performs hybrid search using the rewritten standalone query.
- **Research Agent**: Synthesizes a draft answer based exclusively on retrieved excerpts.
- **Verification Agent**: Fact-checks the draft answer's claims.
- **Correction Agent**: Rewrites answers in a feedback loop to fix unsupported claims.
- **Citation Agent**: Deterministically stamps responses with structured source citations and confidence scores.
- **Store Conversation**: Saves the QA turn to the memory layer (SQLite, Redis, or In-memory) and manages history-aware conversational fallback.

### 2. Pluggy Conversation Memory
Supports SQLite, Redis, and In-memory backends through a unified interface. History is loaded and parsed automatically, maintaining context throughout multi-turn discussions.

### 3. Conversational Fallback Mode
If no matching document chunks are found or the retrieval pipeline experiences service outages, the system automatically redirects to a Conversational Fallback assistant to handle greetings and general queries directly using general LLM knowledge.

### 4. Document Verification & Badging
Admins can review, verify, or reject uploaded documents. Verified document credentials appear with visual badges in the document ledger and are dynamically reflected in RAG citations.

### 5. Admin Task Assignment & Email Alerts
Admins can assign document review tasks to users directly. This triggers automated SMTP email notifications detailing the assignment, which users can view and track on their dashboard.

### 6. Secure OTP Sign-in & Domain Whitelisting
Secures registration and login with a 6-digit OTP verification code sent via SMTP (falls back to local log files in development). Features optional domain whitelist constraints to limit registration to corporate or specific email domains.

---

## 🏗️ System Architecture

```mermaid
graph TD
    Start([User Query]) --> LoadHistory[History Loader Node]
    LoadHistory --> QueryRewriter[Query Rewriter Node]
    QueryRewriter --> |Standalone Query| Retrieve[Retriever Agent]
    Retrieve --> Research[Research Agent]
    Research --> Verify[Verifier Agent]
    Verify --> Router{Verification Router}
    Router -- Pass / Max attempts reached --> Cite[Citation Agent]
    Router -- Fail & attempts < 2 --> Correct[Correction Agent]
    Correct --> Verify
    Cite --> StoreHistory[Store Conversation Node]
    StoreHistory --> End([Final Answer with Citations, Confidence & History])
    
    %% Fallback Paths
    Retrieve -.-> |No documents / Pipeline failure| StoreHistory
```

### Technology Stack
*   **Frontend**: React, TypeScript, Vite, Tailwind CSS, Lucide icons, responsive layouts.
*   **Backend**: FastAPI, SQLAlchemy (ORM), SQLite (default local metadata DB) / PostgreSQL.
*   **Search**: Hybrid Search combining `Rank-BM25` and `Qdrant-Client` (Vector Store).
*   **Embeddings**: Local sentence-transformers model `BAAI/bge-small-en-v1.5` loaded directly in the backend.
*   **Storage**: MinIO (S3-compatible Object Store) for secure PDF and document retention.
*   **Caching**: Redis for session tracking, tokens, and temporary caches.
*   **Orchestration**: LangGraph and LangChain.
*   **LLMs**: Groq API integration (defaulting to Llama-3.3-70b-versatile for verification and Llama-3.1-8b-instant for fast generation).

---

## 📁 Repository Layout

```text
Multi-Agent_RAG_System_for_Verified_Document_Intelligence/
├── backend/                   # FastAPI backend application
│   ├── app/
│   │   ├── agents/            # LangGraph state machine & agent nodes
│   │   ├── api/               # Router endpoints (auth, admin, chat, upload, tasks, analytics)
│   │   ├── config/            # Global settings & security
│   │   ├── database/          # Session management & DB initialization
│   │   ├── memory/            # SQLite/Redis/In-memory store, formatter, rewriter services
│   │   ├── vectorDB/          # Qdrant Vector DB collections & operations
│   │   ├── models.py          # SQLAlchemy schema models
│   │   ├── schemas/           # Pydantic data schemas
│   │   ├── services/          # Services (LLM client, email service, file storage)
│   │   └── rag/               # BM25 lexical caches, reranker, chunking
│   ├── vectorDB/              # Backward-compatibility package proxy
│   ├── tests/                 # Backend pytest test suite (chat pipeline & history stores)
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/                  # React + TypeScript frontend
│   ├── src/
│   │   ├── components/        # Shared UI components
│   │   ├── pages/             # Dashboard, Admin, Chat, Login, Register, Settings
│   │   ├── services/          # HTTP API client integrations (auth, chat, admin)
│   │   └── App.tsx            # Main router and shell layout
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml         # Container configuration for all services
└── README.md                  # Project documentation
```

---

## ⚙️ Environment Configuration

Create a `.env` file inside the `backend/` directory. Refer to [backend/.env.example](file:///d:/Projects/Multi-Agent_RAG_System_for_Verified_Document_Intelligence/backend/.env.example):

| Key | Default Value | Description |
| :--- | :--- | :--- |
| `APP_NAME` | `Multi-Agent RAG System` | The title of the application. |
| `APP_ENV` | `development` | Environment status (`development`, `production`). |
| `DEBUG` | `true` | Enables FastAPI/error trace logs. |
| `GROQ_API_KEY` | *(Required)* | Groq API Key for LLM services. |
| `DATABASE_URL` | `sqlite:///./docchat.db` | Connection string for database. |
| `REDIS_URL` | `redis://localhost:6379/0` | Connection string for Redis. |
| `QDRANT_URL` | `http://localhost:6333` | Connection endpoint for Qdrant. |
| `MINIO_ENDPOINT` | `localhost:9000` | Endpoint for MinIO Object Storage. |
| `MINIO_ACCESS_KEY`| `minioadmin` | MinIO access user. |
| `MINIO_SECRET_KEY`| `minioadmin` | MinIO secret key password. |
| `SMTP_HOST` | *(Optional)* | SMTP server (e.g., `smtp.gmail.com`) for production emails. |
| `SMTP_PORT` | `587` | SMTP outgoing mail port. |
| `SMTP_USERNAME` | *(Optional)* | Outgoing email address. |
| `SMTP_PASSWORD` | *(Optional)* | App-specific login password for SMTP. |
| `ALLOWED_EMAIL_DOMAINS` | *(Optional)* | Comma-separated whitelist (e.g. `gmail.com`). |

*Note: In local development, if SMTP settings are not provided, all generated OTP codes and task notifications are printed to the terminal console and logged into `backend/email_debug.log`.*

---

## 🚀 Getting Started

### Method A: Docker Compose (Recommended)
Make sure you have Docker and Docker Compose installed.

1. Create a `backend/.env` file with your environment variables (including `GROQ_API_KEY`).
2. Build and launch all services simultaneously:
   ```bash
   docker compose up --build
   ```
3. Once running, access the web client at:
   - **Frontend App**: `http://localhost:3000`
   - **FastAPI OpenAPI Docs**: `http://localhost:8000/docs`
   - **MinIO Console**: `http://localhost:9001` (user/password: `minioadmin` / `minioadmin`)
   - **Qdrant Dashboard**: `http://localhost:6333/dashboard`

---

### Method B: Manual Local Setup

#### 1. Setup Storage & Databases
Ensure **Qdrant**, **Redis**, and **MinIO** are installed and running locally, or modify `backend/.env` to point to external instances.

#### 2. Backend Installation
1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Set up a Python virtual environment and activate it:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On Linux/macOS:
   source venv/bin/activate
   ```
3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the FastAPI application:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

#### 3. Frontend Installation
1. Navigate to the `frontend/` directory:
   ```bash
   cd frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:5173`.

---

## 🧪 Testing

The backend includes tests for the retrieval, fallback, memory stores, query reformulation, and verification logic. To run the test suite:

1. Enter the `backend/` folder and activate your virtual environment.
2. Execute the test command:
   ```bash
   python -m pytest
   ```
