# Pathfinder-AI — Backend

Production-grade Node.js + Express + MongoDB backend for the Pathfinder-AI career platform.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js ≥ 18 |
| Framework | Express.js 4 |
| Database | MongoDB + Mongoose |
| Auth | JWT (access + refresh tokens) + bcryptjs |
| AI | OpenAI GPT-4o + Google Gemini 1.5 Flash |
| Jobs | LinkedIn · Indeed · Glassdoor · Google Jobs (RapidAPI / SerpApi) |
| File upload | Multer (PDF / DOCX) |
| PDF parsing | pdf-parse |
| Security | Helmet · CORS · express-rate-limit |
| Validation | express-validator |
| Logging | Winston |

---

## Quick Start

### 1 — Install dependencies

```bash
cd backend
npm install
```

### 2 — Configure environment

```bash
cp .env.example .env
```

Open `.env` and fill in:

| Variable | Description |
|---|---|
| `MONGODB_URI` | Your MongoDB Atlas connection string |
| `JWT_SECRET` | Random string, min 64 chars |
| `JWT_REFRESH_SECRET` | Different random string, min 64 chars |
| `OPENAI_API_KEY` | From [platform.openai.com](https://platform.openai.com) |
| `GEMINI_API_KEY` | From [aistudio.google.com](https://aistudio.google.com) |
| `RAPIDAPI_KEY` | From [rapidapi.com](https://rapidapi.com) |
| `SERPAPI_KEY` | From [serpapi.com](https://serpapi.com) |
| `CLIENT_URL` | URL of your frontend (e.g. `http://127.0.0.1:5500`) |

### 3 — Run

```bash
# Development (auto-restart)
npm run dev

# Production
npm start
```

Server starts on `http://localhost:5000`.  
Health check: `GET http://localhost:5000/api/health`

---

## MongoDB Atlas Setup

1. Go to [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) → Create a free cluster.
2. **Database Access** → Add a new user with username + password.
3. **Network Access** → Add your IP (or `0.0.0.0/0` for dev).
4. **Connect** → "Connect your application" → copy the connection string.
5. Replace `<password>` in the string with your DB user password.
6. Paste into `MONGODB_URI` in your `.env`.

---

## API Reference

### Base URL
```
http://localhost:5000/api
```

### Authentication

| Method | Route | Description |
|---|---|---|
| `POST` | `/auth/register` | Create account |
| `POST` | `/auth/login` | Login |
| `POST` | `/auth/logout` | Logout (protected) |
| `POST` | `/auth/refresh` | Refresh access token |
| `GET`  | `/auth/me` | Get current user (protected) |
| `PUT`  | `/auth/onboarding/role` | Set student/jobseeker role |
| `PUT`  | `/auth/profile` | Save onboarding profile |
| `PUT`  | `/auth/password` | Change password |

### AI Features (all protected)

| Method | Route | Description |
|---|---|---|
| `POST` | `/ai/career-recommendations` | Get personalised career recs |
| `POST` | `/ai/skill-gap` | Analyse skill gap for a target role |
| `POST` | `/ai/chat` | Chat with AI assistant |
| `GET`  | `/ai/chat/history` | Get conversation list / detail |
| `DELETE` | `/ai/chat/:id` | Delete a conversation |

### Roadmap (all protected)

| Method | Route | Description |
|---|---|---|
| `POST`  | `/roadmap/generate` | Generate AI career roadmap |
| `GET`   | `/roadmap` | Get all user roadmaps |
| `GET`   | `/roadmap/:id` | Get single roadmap |
| `PATCH` | `/roadmap/:id/milestone/:mid` | Toggle milestone complete |
| `DELETE`| `/roadmap/:id` | Delete roadmap |

### Jobs

| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/jobs/sources` | None | List configured job APIs |
| `GET` | `/jobs/search?q=&location=&sources=&page=` | Optional | Search jobs |
| `GET` | `/jobs/recommended` | Required | Jobs matched to profile |
| `GET` | `/jobs/:id` | Optional | Get single cached job |

### Resume (all protected)

| Method | Route | Description |
|---|---|---|
| `POST`  | `/resume/upload` | Upload PDF/DOC (multipart field: `resume`) |
| `POST`  | `/resume/:id/analyze` | Run AI analysis on uploaded resume |
| `GET`   | `/resume` | List user resumes |
| `GET`   | `/resume/:id` | Get single resume |
| `DELETE`| `/resume/:id` | Delete resume + file |

---

## Connecting to the Frontend

The frontend (`app.js`) uses `localStorage` for session management. To integrate with this backend, call the APIs with `fetch()` and store the returned `accessToken` in `localStorage` or let the server manage it via httpOnly cookies.

**Example — Login from frontend:**

```javascript
const API = "http://localhost:5000/api";

async function loginUser(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method:      "POST",
    headers:     { "Content-Type": "application/json" },
    credentials: "include",   // send/receive httpOnly cookies
    body:        JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (data.success) {
    localStorage.setItem("pf_token",   data.data.accessToken);
    localStorage.setItem("pf_session", JSON.stringify({ name: data.data.user.name, email }));
  }
  return data;
}
```

**Authenticated requests:**

```javascript
function authHeaders() {
  const token = localStorage.getItem("pf_token");
  return { "Content-Type": "application/json", "Authorization": `Bearer ${token}` };
}

// Career recommendations
const res = await fetch(`${API}/ai/career-recommendations`, {
  method:  "POST",
  headers: authHeaders(),
  credentials: "include",
});
```

---

## Job API Setup

### LinkedIn (RapidAPI)
1. Go to [rapidapi.com](https://rapidapi.com) → search **"LinkedIn Jobs Search"**.
2. Subscribe (free tier available).
3. Copy your `X-RapidAPI-Key` → `RAPIDAPI_KEY` in `.env`.

### Indeed (RapidAPI)
1. Search **"Indeed12"** on RapidAPI.
2. Set `INDEED_RAPIDAPI_HOST=indeed12.p.rapidapi.com`.

### Glassdoor (RapidAPI)
1. Search **"Glassdoor"** on RapidAPI.
2. Set `GLASSDOOR_RAPIDAPI_HOST=glassdoor.p.rapidapi.com`.

### Google Jobs (SerpApi)
1. Sign up at [serpapi.com](https://serpapi.com) (100 free searches/month).
2. Copy your API key → `SERPAPI_KEY` in `.env`.

> **Note:** All job APIs are optional. The backend will serve from its MongoDB cache if no external API keys are configured.

---

## Security Notes

- Passwords hashed with bcryptjs (12 rounds).
- JWT refresh token rotation — old tokens invalidated on use.
- `helmet` sets secure HTTP headers.
- Rate limiting: 100 req/15 min globally, 20 req/15 min on AI endpoints.
- File uploads validated by MIME type + extension (PDF/DOC/DOCX only).
- CORS restricted to `CLIENT_URL`.

---

## Directory Structure

```
backend/
├── src/
│   ├── config/         # MongoDB connection
│   ├── controllers/    # Route handlers
│   ├── middleware/     # Auth, error, upload
│   ├── models/         # Mongoose schemas
│   ├── routes/         # Express routers
│   ├── services/       # OpenAI, Gemini, Jobs, Roadmap logic
│   ├── utils/          # Logger, token helpers
│   ├── app.js          # Express app
│   └── server.js       # HTTP server entry point
├── .env.example
├── package.json
└── README.md
```
