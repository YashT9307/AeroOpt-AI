# AeroOpt AI

AeroOpt AI is an academic/hackathon full-stack resource-intelligence platform using **synthetic, non-operational administrative aviation data**. It is not connected to live infrastructure and must not be used for operational decisions.

## Current build status

- **Phase 1:** monorepo scaffold, React/Vite client shell, Express/TypeScript server, MongoDB models, FastAPI service scaffold and architecture notes.
- **Phase 2 (included in this package):** JWT access authentication, rotating HTTP-only refresh-cookie sessions, viewer-only public registration, role-based authorization, resource read/create/update APIs, dashboard aggregates, data-source registry, staged JSON import jobs, notifications, audit records, approval request/review workflow, synthetic database seed script, setup and API documentation.
- **Not yet implemented:** CSV upload/parser, email delivery for password reset, MFA, frontend-to-API integration, full AI model endpoints, scenario simulation engine, PDF report generation, automated integration/e2e test suites and deployment hardening. These are later phases; this is not yet production-certified.

## Requirements

- Node.js 20.19 or newer
- npm 10 or newer
- MongoDB Atlas or local MongoDB
- Python 3.10+ for the AI service (later phase)

## Quick start (Windows PowerShell)

```powershell
# From the AeroOpt-AI folder
npm install
Copy-Item .env.example .env
```

Edit `.env`. Set a valid MongoDB URI and two different random JWT secrets (at least 32 characters each). Set a unique seed admin password of at least 12 characters. Never share or commit `.env`.

```powershell
npm run seed
npm run dev:server
```

Check `http://localhost:5000/api/health`. To start the frontend too, open another terminal and run `npm run dev:client`, or run `npm run dev` from the root.

## Initial admin account

The seed script creates `SEED_ADMIN_EMAIL` with the password supplied in `SEED_ADMIN_PASSWORD` if that account does not already exist. Credentials are not hard-coded in the source. Keep this password private and rotate it after local setup.

## Documentation

- `docs/architecture.md`
- `docs/database-design.md`
- `docs/security-design.md`
- `docs/phase-2-api.md`
- `docs/phase-2-setup.md`
- `server/tests/phase-2-smoke.md`

## Important scope boundary

All sample records are synthetic. The application is limited to administrative record quality, maintenance workload, general inventory and resource reporting. No weapons, combat missions, tactical targeting, operational route planning or live military-system integration is implemented.
