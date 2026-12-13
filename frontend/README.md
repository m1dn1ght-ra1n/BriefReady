# BriefReady — AI-Powered Project Brief Builder (Frontend)

A clean, modular React + Tailwind CSS SaaS frontend for **BriefReady**, built around the **No-Guess Mode** principle to transform vague client requests into structured, evidence-backed project briefs.

## Tech Stack
- **React 18** + **Vite**
- **Tailwind CSS** (Warm ivory, beige, deep charcoal, and muted taupe editorial palette)
- **React Router DOM v6** (Protected & public routing)
- **Axios** (Centralized API client with `withCredentials: true` for HttpOnly session cookies and 401 session expiration handling)
- **Lucide React** (Minimalist iconography)

## Setup & Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `VITE_API_BASE_URL` in `.env` to match your FastAPI backend URL (default: `http://localhost:8000`).

3. **Run development server:**
   ```bash
   npm run dev
   ```

4. **Build for production:**
   ```bash
   npm run build
   ```

## Demo Credentials
- **Username:** `briefready_demo`
- **Password:** `BriefReady@123`

## FastAPI Backend Integration
All endpoints are mapped in `src/services/api.js`, `src/services/authService.js`, and `src/services/briefService.js`:
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/requests`, `GET /api/requests`, `GET /api/requests/{request_id}`, `DELETE /api/requests/{request_id}`
- `POST /api/requests/{request_id}/analyze`, `GET /api/requests/{request_id}/analysis`
- `GET /api/requests/{request_id}/requirements`, `GET /api/requests/{request_id}/questions`
- `GET /api/requests/{request_id}/readiness`, `GET /api/requests/{request_id}/conflicts`
- `POST /api/requests/{request_id}/scope-analysis`
- `POST /api/requests/{request_id}/generate-brief`, `GET /api/requests/{request_id}/brief`, `PUT /api/requests/{request_id}/brief`
