# WebControl — Project Structure

```text
/
├── backend/
│   ├── config/
│   │   └── env.ts          # Server-side environment loader (never exposed to browser)
│   ├── routes/
│   │   └── api.ts          # Express API endpoints (/api/health, /api/config/status, /api/connectors/validate-url)
│   ├── server.ts           # Express server mounting Vite dev middleware / static dist build
│   ├── .env.example        # Safe backend variable template (no real secrets)
│   └── .gitignore          # Blocks backend/.env* and key files
├── frontend/
│   ├── index.html          # SPA entry document
│   ├── src/                # React + TypeScript + Tailwind UI, data, types, utils, assets
│   ├── .env.example        # Safe public VITE_* variables only
│   └── .gitignore          # Blocks frontend/.env*
├── docs/                   # 01-PRD.md, 02-SRS.md, 03-SAD.md, 04-ROADMAP.md, 05-SECURITY.md
├── .env.example            # Root variable template (no real secrets)
├── .envignore              # Explicit secret & environment ignore list
├── .gitignore              # Git ignore rules protecting all .env* and private key files
├── package.json            # Scripts (dev, start, build, lint)
├── tsconfig.json           # TypeScript config covering frontend/src and backend
└── vite.config.ts          # Vite config with root: frontend/ and outDir: dist/
```

## Secret Protection

- Place real API keys, JWT secrets, and database credentials in `backend/.env` or root `.env` only.
- **Never** prefix secrets with `VITE_` — anything prefixed with `VITE_` is embedded into the public browser bundle.
- `.gitignore`, `.envignore`, `backend/.gitignore`, and `frontend/.gitignore` block all real `.env*`, `.pem`, `.key`, `secrets.*`, and credential files from being committed or pushed, while keeping `.env.example` templates safe to track.
