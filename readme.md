# Conversational AI Chatbot

A full-stack chatbot that maintains persistent, multi-turn conversations. The React interface calls a FastAPI backend, which uses LangChain and Groq/Llama 3.3 to generate responses and Supabase PostgreSQL to store conversations and messages.

## Architecture

```text
React + Vite + Tailwind
        |
        | Axios (VITE_API_BASE_URL)
        v
FastAPI REST API
        |
        +--> LangChain conversation chain --> Groq chat completions
        |
        +--> SupabaseRepository --> Supabase PostgREST --> PostgreSQL
```

- `frontend/src/api.js`: HTTP client and API calls.
- `frontend/src/components/ChatView.jsx`: chat UI and conversation selection.
- `backend/app/main.py`: FastAPI app, CORS, health check, and routers.
- `backend/app/api/`: chat and conversation HTTP endpoints.
- `backend/app/services/`: orchestration, history trimming, and LLM integration.
- `backend/app/chains/conversation_chain.py`: LangChain prompt and message-history chain.
- `backend/app/database/supabase.py`: Supabase/PostgREST data-access layer.
- `backend/app/database/schema.sql`: PostgreSQL tables and indexes.

## Data flow

1. The frontend sends `POST /api/chat` with a message and optional conversation ID.
2. Chat service creates or resolves the conversation.
3. The user message is stored in Supabase.
4. Recent persisted messages are converted to LangChain history, bounded by message-count and token limits.
5. Groq generates the assistant response, with retry handling for timeouts and transient errors.
6. The assistant message and conversation timestamp are persisted.

Conversation history is fetched from the database for each request, so there is no separate in-process session store. The API supports conversation create, list, get, rename, delete, and message retrieval.

## Prerequisites

- Python 3.10+
- Node.js 18+ with npm
- A Groq API key
- A Supabase project

## Setup

### 1. Configure Supabase

Run `backend/app/database/schema.sql` in the Supabase SQL Editor. This creates `conversations` and `messages`, plus indexes and cascade deletion.

In Supabase, collect:

- Project URL
- Service-role key, recommended for server-side access

Keep the service-role key only in the backend environment. Do not expose it to the frontend.

### 2. Configure the backend

From the repository root:

```powershell
cd backend
copy .env.example .env
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Edit `backend/.env` and set at least:

```dotenv
GROQ_API_KEY=your-groq-api-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Start the API:

```powershell
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API: `http://localhost:8000`
- Health: `http://localhost:8000/health`
- Swagger: `http://localhost:8000/docs`

### 3. Configure the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

By default, the frontend uses `http://localhost:8000`. To override it:

```powershell
$env:VITE_API_BASE_URL="http://localhost:8000"
npm run dev
```

## Key configuration

| Setting | Purpose |
|---|---|
| `GROQ_API_KEY` | Groq authentication |
| `LLM_MODEL` | Groq model, default `llama-3.3-70b-versatile` |
| `LLM_TEMPERATURE` | Response randomness |
| `LLM_MAX_TOKENS` | Maximum provider response size |
| `MAX_HISTORY_MESSAGES` | Most recent persisted messages loaded into context |
| `MAX_HISTORY_TOKENS` | Estimated token budget for conversation history |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend database key |
| `CORS_ORIGINS` | Allowed frontend origins |
| `VITE_API_BASE_URL` | Frontend API URL |

## API

- `GET /health`
- `POST /api/chat`
- `POST /api/conversations`
- `GET /api/conversations?limit=50`
- `GET /api/conversations/{id}`
- `GET /api/conversations/{id}/messages`
- `PATCH /api/conversations/{id}`
- `DELETE /api/conversations/{id}`

## Development

```powershell
cd frontend
npm run lint
npm run build
```

## Design decisions

- **Persistent history over in-memory sessions:** conversations survive server restarts and are retrievable from any instance.
- **Context trimming:** both message count and estimated token usage bound LLM context.
- **Provider isolation:** a custom LangChain `BaseChatModel` adapts the Groq OpenAI-compatible API.
- **Safe error mapping:** provider, timeout, database, validation, and not-found failures are translated to structured HTTP responses.
- **Thin data access:** the repository owns Supabase/PostgREST operations and UUID validation.
