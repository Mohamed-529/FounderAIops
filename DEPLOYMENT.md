# Phase 3 Deployment Guide — Render (Backend) + Vercel (Frontend) + MongoDB Atlas

This guide deploys **FounderOps AI** on the 100% free tier with zero paid infrastructure.

---

## 1. MongoDB Atlas Network Access (Required for Render Free Tier)
1. Open MongoDB Atlas → **Network Access** → **Add IP Address**.
2. Click **Allow Access from Anywhere (`0.0.0.0/0`)** (Render free tier uses dynamic outbound IPs).
3. Copy your `mongodb+srv://...` connection string targeting your database (`Leads` or `founderops_ai`).

---

## 2. Deploy FastAPI Backend to Render (Free Tier)
1. Go to [https://dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**).
2. Connect GitHub repository: `Mohamed-529/FounderAIops` (`main` branch).
3. Render automatically reads [`render.yaml`](render.yaml):
   - **Build Command:** `pip install --upgrade pip && pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/health`
4. Set secret environment variables in Render Dashboard:
   - `GEMINI_API_KEY` — your Google AI Studio / Gemini API key *(rotate after hackathon if previously shared)*
   - `MONGODB_URI` — your MongoDB Atlas SRV URI
   - `MONGODB_DB_NAME` — `Leads`
   - `TAVILY_API_KEY` — *(optional; recommended if DuckDuckGo rate-limits on shared cloud IPs)*
   - `CORS_ALLOWED_ORIGINS` — `*` initially, then lock to your exact Vercel domain (e.g. `https://founder-aiops.vercel.app`)
5. Wait for Render deploy to turn **Live**, then verify:
   ```powershell
   Invoke-RestMethod https://<your-render-service>.onrender.com/health
   ```
   Expected: `"status": "ok"`, `"storage_backend": "mongodb"`, `"storage_status": "connected"`, `"gemini_configured": true`.

---

## 3. Deploy React Frontend to Vercel (Free Tier)
1. Go to [https://vercel.com/new](https://vercel.com/new) → Import `Mohamed-529/FounderAIops`.
2. Set **Root Directory** to `frontend`.
3. Vercel auto-detects **Vite** (`npm run build` → `dist`) and uses [`frontend/vercel.json`](frontend/vercel.json).
4. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
5. Click **Deploy**.
6. Once live, optionally update `CORS_ALLOWED_ORIGINS` on Render to your exact Vercel URL.

---

## 4. Production Export Endpoints (Ready Out-of-the-Box)
- **Download Markdown Decision Brief:** `GET /api/v1/missions/{mission_id}/export/markdown`
- **Download Full Provenance JSON:** `GET /api/v1/missions/{mission_id}/export/json`
- **Live HTML Signal Probe (Zero LLM Key):** `POST /api/v1/discovery/probe`
