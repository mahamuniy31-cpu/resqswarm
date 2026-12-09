# ResQSwarm — Autonomous Emergency Response & Supply Chain Logistics Platform

> **"Intelligence That Moves Relief Forward."**

ResQSwarm is a full-stack emergency operations command platform combining multi-agent AI orchestration, hazard-aware geospatial routing around Pune, Maharashtra, atomic warehouse inventory reservations, fleet telemetry, role-based access control, and a disaster simulation centre.

## Architecture

- **Frontend (`client/`)**: React 19, Vite, TypeScript, Tailwind CSS, TanStack Query, React Router, Recharts, Leaflet & OpenStreetMap (`react-leaflet`), Lucide Icons.
- **Backend (`server/`)**: Node.js, Express.js, TypeScript, Zod validation, Google Gemini API (`@google/genai`) with deterministic rule-based fallback, OpenWeather API with scenario fallback, OSRM routing with Haversine + hazard-penalty fallback.
- **Database (`supabase/migrations/`)**: 14 PostgreSQL tables (`profiles`, `emergencies`, `warehouses`, `suppliers`, `inventory_items`, `vehicles`, `emergency_requests`, `request_items`, `deliveries`, `delivery_items`, `ai_agent_runs`, `activity_logs`, `notifications`, `road_hazards`), atomic reservation RPC (`reserve_inventory_atomic`), and Row Level Security (RLS) policies.

## Quick Start

1. **Install dependencies** (already installed if built from workspace):
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

2. **Configure Environment Variables**:
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`
   - Without API keys, ResQSwarm operates cleanly in **Seeded Local Store + Rule-Based Agent Fallback** mode with zero hardcoded secrets.
   - Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only!), `GEMINI_API_KEY`, and `OPENWEATHER_API_KEY` to enable live cloud services.

3. **Run Supabase Migrations** (when using Supabase PostgreSQL):
   - Execute `supabase/migrations/001_initial_schema.sql`
   - Execute `supabase/migrations/002_seed_pune_data.sql`

4. **Start Development Servers**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api`

5. **Build & Test**:
   ```bash
   npm run build
   npm test
   ```

## Deploy to Google Cloud Run (Single Unified URL)

ResQSwarm includes a multi-stage `Dockerfile` that builds both the React frontend and Express backend into one Cloud Run container listening on `$PORT` (`8080`).

### Option 1: Google Cloud Shell (Fastest — No local Docker/gcloud needed)
Open https://shell.cloud.google.com and run:
```bash
git clone https://github.com/mahamuniy31-cpu/resqswarm.git
cd resqswarm
gcloud run deploy resqswarm \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated
```
*(Optional: add `--set-env-vars GEMINI_API_KEY=...,OPENWEATHER_API_KEY=...,SUPABASE_URL=...,SUPABASE_ANON_KEY=...,SUPABASE_SERVICE_ROLE_KEY=...`)*

### Option 2: Google Cloud Console (Continuous GitHub Deploy)
1. Open **Cloud Run** → **Create Service** → **Continuously deploy from a repository**.
2. Connect GitHub repository `mahamuniy31-cpu/resqswarm` (branch `^main$`).
3. Set Build Type to **Dockerfile** (`/Dockerfile`), port `8080`, and **Allow unauthenticated invocations**.
4. Click **Create** — Cloud Run outputs your live `https://resqswarm-xxxx.a.run.app` URL.
