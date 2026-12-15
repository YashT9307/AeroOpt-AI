# Manual Phase 2 smoke test

1. `GET /api/health` returns 200.
2. `POST /api/auth/register` with a valid name/email/password creates a viewer and sets `aeroopt_refresh` as HttpOnly.
3. `GET /api/auth/me` without a bearer token returns 401; with the access token returns the current user.
4. `POST /api/auth/refresh` with the cookie rotates the cookie and returns a new access token.
5. `POST /api/auth/logout` clears the cookie; refresh afterwards returns 401.
6. Viewer can `GET /api/resources/aircraft` but receives 403 on `POST`.
7. Seed administrator can create resource records and read `/api/governance/audit`.
8. Dashboard overview returns counts and clearly labels the dataset as synthetic administrative data.
