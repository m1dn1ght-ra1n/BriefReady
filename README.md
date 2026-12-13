# BriefReady – AI-Powered Project Brief Builder

**Turn Unclear Requests Into Clear Project Plans.**

BriefReady is an AI-powered platform designed to transform vague, incomplete and confusing client requests into clear, structured and editable project briefs.

It helps freelancers, small development teams and startups understand project requirements before starting development by identifying missing information, highlighting unclear requirements and generating relevant clarification questions.

---

## Problem Statement

Freelancers and development teams often receive project requests that lack important details such as features, deadlines, deliverables, technical requirements and responsibilities.

This creates communication gaps, misunderstandings, project delays and repeated revisions.

BriefReady aims to simplify this process by analysing client requests and organising them into structured project requirements.

## Our Solution

BriefReady uses AI to analyse client requests and convert them into organised project briefs.

Instead of making assumptions, it separates confirmed information from unclear and missing details, helping users understand exactly what needs clarification before beginning a project.

## Key Features

### 1. AI Requirement Analysis
Analyses client requests and extracts important project requirements.

### 2. Evidence-Based Classification
Categorises requirements as confirmed, unclear or missing, with supporting original text.

### 3. No-Guess Mode
Prevents assumptions from being treated as confirmed project requirements.

### 4. Smart Question Generator
Generates relevant questions to help users clarify incomplete requirements with clients.

### 5. Project Readiness Score
Provides a score based on the clarity and completeness of project requirements.

### 6. Conflict Detection
Identifies contradictions and inconsistencies within client requests.

### 7. Scope Creep Detection
Highlights potential changes beyond the original agreed project scope when a baseline is available.

### 8. Editable Brief Generator
Creates structured and editable project briefs with organised requirements and deliverables.

---

## How It Works

1. **Submit Request:** Paste the client's original project description.
2. **AI Analysis:** BriefReady analyses the submitted request.
3. **Classify Requirements:** Identifies confirmed, unclear and missing information.
4. **Generate Questions:** Suggests important questions for the client.
5. **Check Readiness:** Calculates the project's readiness score and identifies conflicts.
6. **Generate Brief:** Creates an organised and editable project brief.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| AI Integration | Gemini API / OpenAI API |
| Database | SQLite (local development) |
| Production Database | PostgreSQL |
| ORM | SQLAlchemy |
| API Testing | Swagger UI |
| Version Control | Git & GitHub |
| Deployment | Vercel (Frontend & Backend) |

---

## Project Structure

```text
BriefReady/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── context/
│   │   └── App.jsx
│   │
│   ├── package.json
│   └── .env.example
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── database/
│   │   ├── core/
│   │   └── main.py
│   │
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
│
├── README.md
└── .gitignore
```

*The structure may evolve during development.*

---

## Getting Started

### Prerequisites

Make sure you have installed:

- Python 3.10 or later
- Node.js and npm
- Git
- VS Code
- Gemini API key or OpenAI API key

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL

cd BriefReady
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the environment on Windows:

```bash
venv\Scripts\activate
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

Configure your backend environment variables using the `.env` file.

Start the FastAPI server:

```bash
uvicorn app.main:app --reload
```

Backend API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Configure the frontend environment variables.

Start the development server:

```bash
npm run dev
```

The frontend and backend can now run locally on separate development ports.

---

## Temporary Demo Login

For the current development and testing stage, use:

| Field | Credentials |
|---|---|
| Username | `briefready_demo` |
| Password | `BriefReady@123` |

These are temporary demo credentials for development and testing. Replace them before public deployment.

---

## API Integration

The frontend communicates with the FastAPI backend through REST APIs.

Expected API endpoints include:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/logout` | User logout |
| GET | `/api/auth/me` | Verify authentication |
| POST | `/api/requests` | Submit project request |
| GET | `/api/requests` | Retrieve projects |
| POST | `/api/requests/{id}/analyze` | Analyse requirements |
| GET | `/api/requests/{id}/analysis` | Retrieve analysis |
| GET | `/api/requests/{id}/questions` | Retrieve questions |
| GET | `/api/requests/{id}/readiness` | Retrieve readiness score |
| GET | `/api/requests/{id}/conflicts` | Retrieve conflicts |
| POST | `/api/requests/{id}/generate-brief` | Generate project brief |
| PUT | `/api/requests/{id}/brief` | Update project brief |

*Endpoint availability and exact response formats depend on the implemented backend.*

---

## Deployment – Vercel

Both the frontend and backend are intended to be deployed using Vercel.

### Frontend Deployment

1. Push the frontend code to GitHub.
2. Import the repository into Vercel.
3. Set the frontend directory as the Root Directory.
4. Configure the build command and output directory according to the React build setup.
5. Add the backend API URL as an environment variable.
6. Deploy the application.

### Backend Deployment

1. Configure FastAPI for Vercel's Python runtime.
2. Set the backend directory as the Root Directory, or configure the project for a monorepo deployment.
3. Add the required Python dependencies.
4. Configure backend environment variables.
5. Configure CORS to allow the deployed frontend domain.
6. Deploy the backend.
7. Verify the API using its deployed Swagger documentation endpoint.

### Important Database Consideration

SQLite can be used for local development. However, Vercel serverless functions do not guarantee persistent local filesystem storage.

For production deployment, use a hosted PostgreSQL database or another persistent database service.

---

## Environment Variables

Configure environment variables separately for the frontend and backend.

### Backend `.env`

```env
GEMINI_API_KEY=your_gemini_api_key
SECRET_KEY=your_secret_key
DATABASE_URL=your_database_connection_url
FRONTEND_URL=your_frontend_url
```

If using OpenAI, configure its API key instead of Gemini's.

### Frontend `.env`

```env
VITE_API_BASE_URL=your_backend_api_url
```

Never commit real API keys, passwords, database credentials or secret keys to GitHub.

Use `.env.example` files containing placeholder values.

---

## Security

BriefReady follows important security practices:

- Backend-based credential validation.
- Protected API endpoints.
- Secure authentication and session handling.
- Environment variables for API keys and secrets.
- Input validation.
- Safe error handling.
- Restricted CORS configuration.
- No unnecessary storage of sensitive client information.

---

## Expected Impact

- Improves communication between clients and developers.
- Reduces misunderstandings and repeated revisions.
- Saves time during project planning.
- Helps identify missing requirements early.
- Makes project expectations clearer.
- Supports better project organisation.

---

## Future Scope

- Multilingual requirement analysis.
- Advanced AI-powered project understanding.
- Integration with project management platforms such as Trello and Jira.
- Team collaboration features.
- Automated project documentation.
- Project progress tracking.

---

## Team

Developed as a collaborative project by a team of two members.

**Frontend Developer**
- UI/UX design
- React.js development
- Responsive interface development
- Backend API integration

**Backend & AI Developer**
- Python and FastAPI development
- AI API integration
- Requirement analysis
- Database management
- API development

Both members contribute to testing, integration and overall project development.

---

## Project Status

**Under Development** 🚧

BriefReady is currently being developed with a focus on AI-powered requirement analysis, structured project documentation and a smooth user experience.

---

## Project Vision

Our goal is to make project requirements clearer before development begins, helping clients and developers work with better understanding, fewer assumptions and more confidence.

**BriefReady – Making Project Requirements Clear Before Development Begins.**
