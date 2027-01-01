# Deployment Guide — IQRA QURAN LEARNING INSTITUTE (اقرا قرآن لرننگ انسٹیٹیوٹ)

This web-based Islamic Educational LMS is built with **Next.js 15 (App Router, TypeScript, Tailwind CSS v4)** and a **centralized SQLite database** (`node:sqlite`, zero native compilation required) designed for reliable domain & web hosting deployment.

## Quick Local Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The database (`data/iqra-lms.db`) is automatically created and seeded on first request.

## Evaluation Portal Credentials

All seeded demo accounts use password: **`Password@123`**

| Portal | Email | Route |
|---|---|---|
| Super Admin | `superadmin@iqraquran.edu` | `/portal/super-admin` |
| Admin | `admin@iqraquran.edu` | `/portal/admin` |
| Teacher (Hifz & Tajweed) | `ustadh.tariq@iqraquran.edu` | `/portal/teacher` |
| Teacher (Qaida & Nazra) | `ustadha.ayesha@iqraquran.edu` | `/portal/teacher` |
| Student | `zaid.ahmed@iqraquran.edu` | `/portal/student` |
| Parent (linked to 2 children) | `parent.ahmed@iqraquran.edu` | `/portal/parent` |
| Accountant | `accountant@iqraquran.edu` | `/portal/accountant` |

> **Security Note:** Before launching on a live public domain, change all seeded passwords and set a strong `SESSION_SECRET` in `.env`.

## Production Deployment Options

### Option 1: Docker / VPS (Recommended — DigitalOcean, Hostinger VPS, Hetzner, AWS EC2)
1. Copy `.env.example` to `.env` and set a strong `SESSION_SECRET`.
2. Run:
   ```bash
   docker compose up -d --build
   ```
3. Point your domain (`iqraquran.edu`) to your server IP and configure Nginx or Caddy with free Let's Encrypt HTTPS proxying to `127.0.0.1:3000`.

### Option 2: Node.js Hosting (PM2 + Nginx)
```bash
npm ci
npm run build
pm2 start npm --name "iqra-lms" -- start
```

### Option 3: Vercel
Vercel deployments should use a shared persistent Turso/libSQL database. Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and `AUTH_SECRET` in the Vercel project environment variables, then redeploy. If the database URL/token are missing, the app falls back to per-instance `/tmp` SQLite so pages stay online instead of crashing, though changes will not persist across serverless instances. A fresh production database bootstraps the configured super-admin only; demo courses/users are seeded for development, so public courses come from courses managed in the Super Admin portal.

## Scaling Notes
- All database access is centralized in `src/db/index.ts` and `src/db/schema.ts`.
- Public course pages and Super Admin course management read from the same database; only active, published courses appear publicly.
- Super Admin includes a live **System Backup JSON** download (`/api/super-admin/backup`) and full audit log.
- Back up `/app/data/iqra-lms.db` daily via cron or volume snapshots.
