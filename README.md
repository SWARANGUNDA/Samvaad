# Samvaad

**Samvaad** is a full-stack social media platform built as a B.Tech web development project and refined with a modern design system, hardened security, real-time messaging, vertical Reels, creator analytics, and an integrated AI Studio.

## Key Features

- **Unified Social Feed & Explore** — Share and discover photos, short videos (Reels), audio tracks, and written blogs with category filtering, pagination, sorting, likes, comments, saves, inline edit/delete, and live Socket.IO engagement updates.
- **Vertical Reels Player** — Full-screen snap-scrolling video feed with autoplay/pause, mute toggle, view tracking, comments modal, and share-to-DM.
- **Real-Time Messaging & Groups** — 1:1 DMs and group chats powered by Socket.IO + PostgreSQL with typing indicators, read receipts, online presence (Redis with automatic in-memory fallback), media attachments, safe shared-post previews, group renaming, icon uploads, and admin member controls.
- **Private Accounts & Follow Requests** — Toggle account privacy with real pending follow requests (Accept/Decline in Notifications), privacy enforcement across posts/comments/likes/connections, and session revocation on password change.
- **AI Studio (Mistral AI)** — Built-in **Bittu** conversational companion (persistent history) and **Content AI** viral idea generator with trending themes and strategy breakdowns (with graceful offline fallback).
- **Creator Analytics & Activity History** — Real daily views, likes, comments, shares, engagement rate, dark-mode-aware Recharts visualizations, top-performing posts, and Liked/Commented/Saved history.
- **Responsive Design System** — Tailwind CSS v4 with semantic light/dark tokens (`[data-theme='dark']`), desktop rail / tablet compact rail / mobile bottom navigation, custom toast & confirmation dialogs, keyboard-accessible modals, and lazy-loaded route code splitting.

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS v4, React Router 7, Recharts, Socket.IO Client, Emoji Picker React
- **Backend:** Node.js, Express 4, PostgreSQL, Sequelize 6, Socket.IO 4, Helmet, Express Rate Limit, Express Validator, Bcryptjs, JWT, Multer (Cloudinary or local `/uploads` fallback), Winston, Prometheus (`prom-client`)
- **AI & Optional Services:** Mistral AI API, Redis (presence + Socket.IO adapter, optional)

## Quick Start (Local Development)

### 1. Backend
```bash
cd backend
cp .env.example .env
# Edit .env with your PostgreSQL connection, strong JWT_SECRET, and optional Cloudinary/Mistral keys
npm install
npm run seed   # Optional: creates demo users & sample content
npm run dev    # Starts API & Socket.IO on http://localhost:3001
```

**Demo account (after `npm run seed`):** `demo` / `Samvaad123`

### 2. Frontend
```bash
cd frontend
npm install
npm run dev    # Proxies /api, /uploads, and /socket.io to localhost:3001
```

### 3. Docker Compose (Full Stack)
```bash
# Create a root .env with JWT_SECRET=<strong-random-string>
docker compose up --build
```
- Frontend: `http://localhost:8080`
- Backend API & Health: `http://localhost:3001/api/health`

## Architecture Notes

- **Security:** Parameterized SQL queries throughout, JWT `tokenVersion` revocation on password change/logout-all, membership checks on all REST & WebSocket conversation events, strict CORS allowlist, Helmet headers, MIME/size-limited uploads, and hashed expiring password-reset tokens.
- **Resilience:** Runs cleanly without Redis (in-memory presence fallback) or Cloudinary (local `/uploads` fallback) or Mistral API (curated fallback mode).
