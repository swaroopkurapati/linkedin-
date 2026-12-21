# ReferralPulse — LinkedIn Referral & Outreach Tracker

A mobile-friendly, single-user, **100% local-first** web app with an optional **Node/Express local backend** (atomic JSON disk storage + server-side AI proxy) and automatic browser IndexedDB fallback.

## Features
- **LinkedIn `Connections.csv` Parser:** Automatically skips LinkedIn’s intro preamble, handles missing emails cleanly, deduplicates rows, and preserves your sent-message history on re-upload.
- **Resume Parsing (Client-Side):** Supports `.pdf`, `.docx`, `.txt`, and `.md` to extract your target role, skills, years of experience, and summary—plus full manual editing.
- **Hiring / Recruiting Role Classification:** Automatically identifies **Talent Acquisition**, **Recruiters & Staffing**, **HR & People Ops**, and optional **Hiring / Team Leads**.
- **Hybrid Personalized Message Composer:**
  - **Smart Local Templates (default, offline, free):** Quick LinkedIn DM, Referral Request DM, Email Draft (with Subject + one-tap `mailto:`), and Follow-Up Nudge.
  - **Local AI Proxy (`POST /api/ai/enhance`):** Call Ollama, NVIDIA Integrate (Nemotron), OpenAI, OpenRouter, or any OpenAI-compatible server via your local Express server so API keys stay in `.env` and never hit CORS or leak to the browser.
- **Dual Local Persistence:**
  - **Disk DB (`server/data/referral-pulse-db.json`)** via Express with atomic writes when the backend is running (auto-migrates existing IndexedDB data on first connection).
  - **IndexedDB Cache/Fallback** so the UI works even if opened without the server.
- **Outreach Tracker (Mini CRM):** Track status, exact sent message history & timestamps, follow-up dates, notes, CSV exports, and JSON backup/restore.

## Setup & Running Locally

### Development (Backend + Frontend together)
```bash
npm install
npm run dev
```
- Frontend: `http://localhost:5173` (proxies `/api` to `http://127.0.0.1:3001`)
- Backend API: `http://127.0.0.1:3001`

### Production Single-Server Mode
```bash
npm run build
npm start
```
Serves both the built app and `/api` from `http://127.0.0.1:3001`.

### Optional: Configure Cloud AI via `.env`
Copy `.env.example` to `.env` and set your provider/key:
```env
AI_PROVIDER=nvidia   # or ollama, openai, openrouter, custom
AI_API_KEY=your-key-here
```
Restart the server after editing `.env`. The server never sends `AI_API_KEY` to the browser.

## API Endpoints
- `GET /api/health` — backend status, disk file path, AI config readiness (no secrets)
- `GET /api/state` — load full persisted state
- `PUT /api/state` — save full/partial state
- `PUT /api/connections` — save connections
- `PUT /api/resume` — save resume profile
- `PUT /api/preferences` — save non-secret AI preferences + dark mode
- `DELETE /api/state` — clear disk DB
- `POST /api/ai/enhance` — server-side AI message drafting proxy

## Honest Data Limitations
- LinkedIn `Connections.csv` only contains each connection’s title and company—not whether they are *actively hiring* right now.
- Email addresses only appear if the connection chose to share them in your export.
- No scraping or automated LinkedIn messaging—you send messages manually via Copy, `mailto:`, and LinkedIn links.
