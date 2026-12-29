# CareConnect — Mental Health Support & Wellness Platform

CareConnect is a unified full-stack web application (Node.js, Express, Socket.IO, PostgreSQL/Sequelize, and responsive HTML/CSS/JS) connecting patients, peer volunteers, and therapists.

## Features
- **Authentication & RBAC:** JWT-based signup/login (`patient`, `volunteer`, `therapist`, `admin`), rate-limited auth endpoints, and SMTP password reset.
- **Mood Tracker:** Daily mood, sleep, stress, and energy logging with Chart.js trend visualization.
- **Private Journal:** Searchable, private reflections with tags.
- **Support Chat:** Real-time Socket.IO rooms & direct messages, plus **CareConnect AI** powered by Google Gemini (with graceful offline fallback).
- **Therapy Schedule:** FullCalendar appointment view, therapist selection, and conflict-checked booking.
- **Wellness Activities:** Filterable group sessions with join/leave registration.

## Local Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   Copy `.env.example` to `.env` and fill in `DATABASE_URL` (or `DB_*`), `JWT_SECRET`, and optional `GEMINI_API_KEY` / `SMTP_*` credentials.
3. **Migrate & seed database:**
   ```bash
   npm run migrate
   npm run seed
   ```
4. **Start server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5000`.

## Deploying on Render
1. Create a free PostgreSQL database on **Neon** or **Supabase** and copy the `DATABASE_URL`.
2. Push this repository to GitHub and create a **Web Service** on **Render** (or use `render.yaml` Blueprint).
3. Add the required environment variables (`DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, `DB_SSL=true`, `DB_SYNC=true`, and optional `GEMINI_API_KEY`, `SMTP_*`).
4. Health check endpoint: `/health`.

## Maintainer
- **Gaurav Ahire** — [gauravahire098@gmail.com](mailto:gauravahire098@gmail.com)
