# Conversational AI Chatbot

A production-style, multi-turn chatbot with a React frontend and a FastAPI backend.

- **LLM:** NVIDIA NIM (`langchain-nvidia-ai-endpoints`), Groq kept as an optional fallback
- **Safety:** NVIDIA NeMo Guardrails (`RunnableRails`) plus deterministic input checks and PII output redaction
- **Rate limiting:** SlowAPI (per-route, IP based)
- **Persistence:** Supabase (Postgres via REST) — `conversations` and `messages` tables
- **Frontend:** React 19 + Vite + Tailwind, Markdown + syntax-highlighted responses

## Architecture

```
User → React UI → FastAPI /api/chat
                       │
                       ├─ rate limit (SlowAPI)
                       ├─ input safety check (GuardrailsService.check_input)
                       ├─ load history from Supabase
                       ├─ prompt | NeMo RunnableRails | NVIDIA NIM | parser
                       ├─ output sanitization (PII redaction)
                       └─ persist user + assistant messages → return
```

Every chat turn is persisted, so conversations survive reloads and the model receives the
prior turns as context on the next request. The current user turn is excluded from the
history passed to the prompt to avoid duplicating it.

## Layout

```
backend/
  app/
    .env               # environment config (copied from template; secrets live here)
    api/            # /api/chat and /api/conversations routers
    chains/         # prompt + LCEL chain
    core/           # settings, logging, rate limiter, exceptions
    database/       # Supabase REST repository + schema.sql
    guardrails/     # NeMo Guardrails wrapper + input/output checks
    schemas/        # Pydantic models
    services/       # chat orchestration, LLM factory, history
  .env.example
  requirements.txt

frontend/
  src/
    pages/HomePage.jsx  # landing page (/)
    components/ChatView.jsx  # chat UI (/chat)
    api.js              # axios client
```

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+ with npm
- A NVIDIA NIM API key (or a Groq key if using the fallback provider)
- A Supabase project

### 1. Supabase

Run `backend/app/database/schema.sql` in the Supabase SQL editor. It creates the
`conversations` and `messages` tables and indexes (idempotent).

### 2. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt

copy app\.env app\.env.new   # then fill in missing values in app/.env
python -m uvicorn app.main:app --reload --port 8000
```

Required environment variables (see `backend/app/.env`):

| Variable | Description |
| --- | --- |
| `LLM_PROVIDER` | `nvidia` (default) or `groq` |
| `NVIDIA_API_KEY` | NVIDIA NIM API key |
| `NVIDIA_MODEL` | Model id, default `meta/llama-3.3-70b-instruct` |
| `NVIDIA_BASE_URL` | Default `https://integrate.api.nvidia.com/v1` |
| `GROQ_API_KEY` | Optional, only for the `groq` provider |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side key (preferred) |
| `GUARDRAILS_ENABLED` | `true`/`false` |
| `RATE_LIMIT_CHAT` | e.g. `20/minute` |
| `RATE_LIMIT_CONVERSATIONS` | e.g. `60/minute` |

Settings load from `backend/app/.env`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

`frontend/.env` sets `VITE_API_BASE_URL=http://localhost:8000` (no trailing slash).
The app is served at `/` (home) and `/chat` (chat).

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness/version |
| `POST` | `/api/chat` | Send `{ "message": "...", "conversation_id": "..." }` (id optional) |
| `GET` | `/api/conversations` | List conversations |
| `POST` | `/api/conversations` | Create conversation |
| `GET` | `/api/conversations/{id}` | Conversation metadata |
| `GET` | `/api/conversations/{id}/messages` | Conversation + messages |
| `PATCH` | `/api/conversations/{id}` | Rename conversation |
| `DELETE` | `/api/conversations/{id}` | Delete conversation (cascades messages) |

Interactive docs: `http://localhost:8000/docs`.

## Development

```bash
# frontend lint + production build
cd frontend
npm run lint
npm run build

# backend syntax/import check
cd backend
python -c "import app.main"
```

## Design decisions

- **Persistent history over in-memory sessions:** conversations survive restarts and stay
  consistent across workers; history is reloaded from Supabase each turn.
- **Context trimming:** message-count and estimated-token limits bound the prompt size.
- **Modular provider:** `LLM_PROVIDER` selects NVIDIA NIM (default) or Groq behind a single
  `get_chat_model()` factory.
- **Layered safety:** deterministic input checks and output redaction always run; NeMo
  Guardrails is an additive layer that can be enabled or disabled.
- **Safe error mapping:** provider, timeout, database, validation, and not-found failures map
  to structured HTTP responses.


## Safety & limits

- **Input:** regex-based prompt-injection/jailbreak patterns plus a length cap. Blocked
  turns are persisted with a safe refusal so history stays consistent.
- **Output:** email/phone/card patterns are redacted before persistence and response.
- **NeMo Guardrails:** applied by wrapping the chat model inside the prompt chain
  (`prompt | RunnableRails | parser`). If rails fail to initialize, the app continues with
  the deterministic checks above.
- **Rate limits:** chat `20/minute`, conversation endpoints `60/minute` by default.

## Notes

- The backend reads history from Supabase on each turn; there is no separate in-memory
  session store, so multiple workers/replicas stay consistent.
- LLM calls retry transient failures (429/5xx/timeouts) with exponential backoff.
