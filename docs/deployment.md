# AgriBid WorkSphere — Deployment Guide

## 1. Architecture Overview
- **Frontend:** Next.js `16.4.6` (`pnpm build && pnpm start` on port `3000`)
- **Backend:** FastAPI + Uvicorn (`uvicorn app.main:app` on port `8000`)
- **Database:** PostgreSQL `17` (`docker-compose.yml` or managed PostgreSQL)
- **Persistent Uploads:** Local filesystem volume mapped to `backend/uploads/`

---

## 2. Environment Configuration
1. Copy `backend/.env.example` -> `backend/.env` and set production values:
   - `DATABASE_URL`: PostgreSQL connection string (`postgresql+psycopg://...`)
   - `FRONTEND_URL`: Public HTTPS origin of the frontend (e.g. `https://worksphere.example.com`)
   - `SECRET_KEY`: High-entropy random string (`openssl rand -hex 32`)
   - Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GITHUB_WEBHOOK_SECRET`, `SMTP_*`
2. Copy `frontend/.env.example` -> `frontend/.env.local` and set `NEXT_PUBLIC_API_BASE_URL` to your backend `/api/v1` URL.
3. Update CORS `allow_origins` in `backend/app/main.py` to match your production `FRONTEND_URL` before deploying behind a public domain.

---

## 3. Database & Backend Deployment
```bash
docker compose up -d
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head
.venv/bin/python create_admin.py
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```
*(Note: Keep Uvicorn at **1 worker** when using the in-process `NotificationBroker`, or replace `NotificationBroker` with Redis Pub/Sub before scaling to `--workers > 1`.)*

---

## 4. Frontend Production Build
```bash
cd frontend
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

---

## 5. Reverse Proxy (Nginx / Caddy) Notes
- Enable **HTTPS + HTTP/2** so browser tabs multiplex SSE streams + REST API calls without hitting HTTP/1.1's 6-connection limit.
- Disable response buffering for `/api/v1/notifications/stream` (the backend also emits `X-Accel-Buffering: no`):
  ```nginx
  location /api/v1/notifications/stream {
      proxy_pass http://127.0.0.1:8000;
      proxy_http_version 1.1;
      proxy_buffering off;
      proxy_cache off;
      proxy_read_timeout 3600s;
  }
  ```
