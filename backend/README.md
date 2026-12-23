# WebControl Backend (Express + MongoDB + Hardened Security)

## Folder Layout
- `server.ts` — Express server entry point mounting security middleware, `/api/*`, and Vite/dist frontend.
- `config/env.ts` — Server-side environment loader with in-memory random signing fallbacks when optional secrets are omitted in local preview.
- `config/db.ts` — Mongoose connection manager with `strictQuery` and `sanitizeFilter` enabled.
- `models/index.ts` — Partitioned schemas (`User`, `Company`, `Backup`, `Deployment`, `SecurityAlert`, `AuditLog`) with field caps and hidden sensitive fields.
- `utils/crypto.ts` — Salted `scrypt` password hashing, constant-time verification, AES-256-GCM secret encryption, token masking, and HMAC-SHA256 webhook signing.
- `middleware/security.ts` — Helmet security headers, strict CORS allowlist, recursive MongoDB operator/prototype sanitizer, rate limiters, and outbound URL validation.
- `middleware/auth.ts` — JWT Bearer auth, database readiness guard, RBAC permission checks, and company-level scope enforcement.
- `routes/auth.ts` — `/api/auth/status`, one-time `/api/auth/setup`, `/api/auth/login`, `/api/auth/me`.
- `routes/companies.ts` — Tenant-isolated CRUD, draft/approve/publish, connector token rotation, backups & restore.
- `routes/security.ts` — Security alert triage, append-only audit log reader, and RBAC user management.

## Getting Started with MongoDB
1. Copy `backend/.env.example` to `backend/.env` (ignored by `.gitignore` and `.envignore`).
2. Set `MONGODB_URI` to your MongoDB Atlas or local MongoDB connection string (or configure it in **Settings → Secrets**).
3. Restart the server; verify connection at `GET /api/health`.
4. Create your first Super Administrator via `POST /api/auth/setup` (locks permanently once claimed).
