# VeriVoice

VeriVoice is a small voice-forensics app: you upload or record a clip, and it
gives you a probability that the voice is human or AI-generated, along with the
acoustic measurements behind that call.

It started as a weekend project to understand what actually separates synthetic
speech from real speech, and it grew into a full stack with accounts, history,
an admin dashboard and a score for how usable each sample is. It is a research
prototype, not a production moderation tool — treat the output as a hint, not a
verdict.

## What's in here

This is a monorepo with three services:

- **`frontend/`** — React 19 + TypeScript + Vite + Tailwind 4. The UI, the
  recorder, the spectrogram/quality views, and the browser-side audio decoding.
- **`backend/`** — Fastify 5 + PostgreSQL. Auth, uploads, analyses, admin.
- **`ai-service/`** — a small FastAPI service. It's optional; the backend has a
  local heuristic fallback, and the service currently mirrors that heuristic. It
  exists as the place to drop a real model later.

PostgreSQL runs through Docker so you don't have to install it yourself.

## How it works

1. The browser decodes the file with the Web Audio API and pulls out features
   like RMS level, spectral centroid, zero-crossing rate, dynamic range,
   spectral flatness and peak.
2. For WAV uploads, the backend re-decodes the file and measures the features
   again, so a doctored `features` payload can't swing the result. For
   compressed formats it falls back to the browser-computed features, because it
   doesn't ship an audio decoder.
3. The backend turns those features into an AI probability with a small
   heuristic (flatness, zero crossings, centroid, compression, loudness). If
   `AI_SERVICE_URL` is set and the service answers, its probability is used
   instead.
4. The result is stored in Postgres; the audio file is kept on local disk and
   served back only to its owner. Administrators can review metadata in the
   console but cannot play or download other people's recordings.
5. Every analysis also gets a **quality score**, which warns you when a clip is
   too short, too quiet, clipped, or basically silent. Bad audio produces bad
   verdicts, so this is probably the most useful number on the page.

## Prerequisites

- Node.js 22+ (built and tested on 22.13)
- Docker (for Postgres) — or your own Postgres if you prefer
- Python 3.11–3.12 if you want to run the AI service. The core requirements are
  fine on newer Python, but the ML extras aren't all available yet.

## Running it

Each service gets its own terminal. Don't start the backend twice — the second
one will crash with `EADDRINUSE`.

### 1. Database

```bash
docker compose up -d
```

This starts Postgres on `localhost:55432` (the unusual port is deliberate, to
avoid clashing with a local install) and pgAdmin on `localhost:5050`.

### 2. Backend

```bash
cd backend
cp .env.example .env     # first time only
npm install
npm run dev
```

It runs on `http://localhost:3000` and applies migrations plus seeds the default
accounts on startup. Check it with:

```bash
curl http://localhost:3000/health
```

Important: the bundled `docker-compose.yml` exposes Postgres on **55432**, and
`.env.example` matches that. If you point the backend at a different Postgres
(your own on 5432/5433, say), make sure `DB_*` in `backend/.env` agrees with
whatever is actually listening. A mismatched port is the most common "database
unavailable" cause.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The API base URL defaults to
`http://localhost:3000` and can be changed in Settings.

### 4. AI service (optional)

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Then set `AI_SERVICE_URL=http://localhost:8000` in `backend/.env`. If the service
is down, the backend quietly falls back to its own scoring, so it's safe to leave
it off.

## Default accounts

Seeding is for development only. The admin is created from env vars; the demo
member only appears when `NODE_ENV !== 'production'`.

| Role  | Email                 | Password   |
| ----- | --------------------- | ---------- |
| Admin | `admin@verivoice.app` | `Admin123!` |
| User  | `user@verivoice.app`  | `User123!`  |

Admin account creation requires the invite code from `ADMIN_INVITE_CODE`
(default `VERIVOICE-ADMIN`). Change all of this before deploying anywhere real.

## Configuration

Backend settings live in `backend/.env` (see `backend/.env.example` for the full
list). The ones you'll actually touch:

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `3000` | Backend HTTP port |
| `DB_*` / `DATABASE_URL` | Docker defaults | Use either the parts or one URL |
| `JWT_SECRET` | dev placeholder | Set a long random value in production |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `15` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token lifetime |
| `DECISION_THRESHOLD` | `0.6` | Above this → AI, below `1 - threshold` → human |
| `AI_SERVICE_URL` | `http://localhost:8000` | Leave unset to skip the AI service |
| `ADMIN_INVITE_CODE` | `VERIVOICE-ADMIN` | Needed to register an admin |
| `MAX_UPLOAD_SIZE_MB` | `25` | Upload cap |

The backend warns at startup if it's in production and still using the default
JWT secret, admin invite code or admin password.

## API at a glance

All analysis routes require a bearer token.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Get access + refresh tokens |
| `POST` | `/api/auth/refresh` | Rotate an access token |
| `GET` | `/api/auth/me` | Current user |
| `PATCH` | `/api/auth/profile` | Update display name |
| `POST` | `/api/auth/password` | Change password, signs out other sessions |
| `POST` | `/api/auth/logout` / `/logout-all` | End one or all sessions |
| `POST` | `/api/auth/account/delete` | Delete the account and its data |
| `POST` | `/api/analyses` | Upload audio (multipart) and analyze it |
| `GET` | `/api/analyses` | Your recent analyses |
| `GET` | `/api/analyses/:id` | One analysis (owner only) |
| `GET` | `/api/analyses/:id/audio` | Stored audio (owner only, admins excluded) |
| `DELETE` | `/api/analyses/:id` | Delete one analysis (owner only) |
| `DELETE` | `/api/analyses` | Delete all of your analyses |
| `GET` | `/api/admin/users` | List users with counts (admin) |
| `POST` | `/api/admin/users` | Create a user or admin (admin) |
| `PATCH` | `/api/admin/users/:id` | Edit name/email/password/role (admin) |
| `PATCH` | `/api/admin/users/:id/role` | Promote/demote (admin) |
| `DELETE` | `/api/admin/users/:id` | Remove a user (admin) |
| `GET` | `/api/admin/analyses` | All analyses, metadata only (admin) |
| `DELETE` | `/api/admin/analyses/:id` | Remove an analysis (admin) |
| `GET` | `/api/admin/stats` | Basic counts (admin) |

Auth uses a short-lived JWT access token plus rotating refresh tokens stored in
the database. Expired refresh tokens are pruned periodically.

## Helper scripts

Backend:

```bash
npm run typecheck   # tsc --noEmit
npm test            # unit tests for detection, WAV parsing, mapping, passwords
npm run build       # compile to dist/
npm start           # run the compiled server
npm run db:migrate  # apply migrations
npm run db:seed     # seed users
npm run db:setup    # migrate + seed
```

Frontend:

```bash
npm run lint        # oxlint
npm run build       # type-check and build
npm run preview     # preview the build
```

## Testing

Backend unit tests use the built-in Node test runner (via `tsx`) and need no
database:

```bash
cd backend && npm test
```

GitHub Actions (`.github/workflows/ci.yml`) runs backend typecheck/tests/build,
frontend lint/build, and an import check for the AI service on every push and
pull request. There are no frontend or end-to-end tests yet.

## Troubleshooting

- **`EADDRINUSE: 0.0.0.0:3000`** — something is already serving on 3000, usually
  another `npm run dev`. Find it with `lsof -iTCP:3000 -sTCP:LISTEN` and stop the
  extra process instead of starting a third.
- **`database unavailable`** — your `backend/.env` DB port/credentials don't
  match the running Postgres. `docker compose ps` should show the container, and
  the DB port should be the one in `.env`.
- **400 from `/api/analyses`** — usually missing or malformed audio features.
  Out-of-range values are clamped, so this means the `features` field was absent
  or not valid JSON. WAV is re-measured on the server, so try a WAV if a
  compressed format is giving you trouble.
- **CORS errors** — `CORS_ORIGIN` in `backend/.env` must include the frontend
  origin (`http://localhost:5173` by default).

## Honest limitations

- The detector is a heuristic over a handful of spectral features, not a trained
  classifier. It is easily fooled and should not be used for high-stakes
  decisions.
- Only WAV is verified server-side. Other formats trust the browser's
  measurements.
- Uploaded audio is stored unencrypted on the backend's disk.
- Test coverage is limited to backend unit tests for the core logic; there are
  no integration, frontend or end-to-end tests yet.

## License

MIT. See [LICENSE](LICENSE).
