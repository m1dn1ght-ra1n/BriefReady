# BriefReady – Backend API

FastAPI backend for **BriefReady – AI-Powered Project Brief Builder**, built around strict **No-Guess Mode** requirements extraction, evidence-grounded classification, explainable readiness scoring, conflict & scope-creep detection, and editable 12-section project briefs.

## 1. Local Setup & Execution

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `.env` and set your AI provider credentials:
- For **Gemini** (default): set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=<your_key>`
- For **OpenAI**: set `AI_PROVIDER=openai` and `OPENAI_API_KEY=<your_key>`

Start the development server:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Interactive Swagger UI: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

## 2. Running Automated Tests

```bash
pytest -v
```

## 3. Demo Authentication

- **Username:** `briefready_demo`
- **Password:** `BriefReady@123`

All `/api/requests/*` endpoints require `Authorization: Bearer <access_token>`.

## 4. React + Tailwind Frontend Integration

1. Configure `FRONTEND_ORIGINS` in `.env` (default allows `http://localhost:5173` and `http://localhost:3000`).
2. Store the JWT from `POST /api/auth/login` and attach `Authorization: Bearer <token>` on every API request.
3. On `401 Unauthorized`, clear client session state and redirect to the login screen.
4. On `422 Unprocessable Entity`, read `error.errors` (`[{ field, message }]`) to display inline field validation errors.
