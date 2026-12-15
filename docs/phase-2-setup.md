# Phase 2 setup (Windows PowerShell)

1. Install Node.js 20.19+ and MongoDB Atlas or local MongoDB.
2. In the project root, run `npm install`.
3. Copy `.env.example` to `.env` and set `MONGODB_URI`, `CLIENT_ORIGIN`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD`.
4. Use two different random secrets (at least 32 characters). Do not commit `.env`.
5. In Atlas, add your current public IP under Network Access. For a changing home connection, update the allowlist when required; avoid `0.0.0.0/0` except for a brief, controlled test.
6. Seed synthetic records: `npm run seed`.
7. Start app: `npm run dev:server` (or `npm run dev` for client and server).
8. Check `http://localhost:5000/api/health`.

The API listens on port 5000. The Vite client normally listens on 5173. The refresh cookie is HTTP-only and the browser must use credentialed requests. The frontend API service will be wired in a later integration phase.
