# Phase 2 API reference

Base URL: `http://localhost:5000/api`. All protected routes require `Authorization: Bearer <accessToken>`. Login/register/refresh set an HTTP-only refresh cookie; browser clients must send credentials. Access tokens expire after 15 minutes and refresh tokens rotate on use.

## Authentication
- `POST /auth/register` — `{name,email,password}`. Public registration always creates a `viewer`.
- `POST /auth/login` — `{email,password}`.
- `POST /auth/refresh` — rotates the HTTP-only refresh cookie.
- `POST /auth/logout` — revokes the refresh session.
- `GET /auth/me` — current user.

## Dashboard
- `GET /dashboard/overview`
- `GET /dashboard/analytics`

## Resource records
- `GET /resources/aircraft|crew|maintenance|inventory?page=1&limit=20`
- `POST /resources/{kind}` — system_admin/data_manager.
- `PATCH /resources/{kind}/{id}` — system_admin/data_manager.

## Data centre
- `GET /data/sources`, `POST /data/sources`
- `GET /data/jobs`, `GET /data/quality`, `GET /data/lineage`
- `POST /data/import` — accepts a JSON batch up to 1,000 rows; this phase records it for review and does not silently write imported rows.

## Notifications and governance
- `GET /notifications`, `PATCH /notifications/{id}/read`
- `GET /governance/audit` — system_admin/auditor
- `GET /governance/approvals`, `POST /governance/approvals`, `PATCH /governance/approvals/{id}/review`

All responses use `{success,data?,message?,meta?}`. Validation errors return HTTP 400; unauthenticated requests 401; insufficient role 403; duplicate keys 409.

## Role policy
- `system_admin`: all administrative API operations and governance review.
- `data_manager`: create/update resource records, register sources, submit imports, request approvals.
- `analyst`: read dashboard/resources/data and request approvals.
- `viewer`: read dashboard/resources/data and notifications.
- `auditor`: read dashboard/resources/data, audit logs, approvals; review approvals (cannot review their own request).

Public registration is viewer-only. Elevated roles must be assigned out-of-band by a trusted administrator. The seed script creates only the initial local administrator.

## Scope and limitations
This phase uses synthetic administrative records only. JSON ingestion is staged for review; CSV upload/parsing, password-reset email delivery, MFA, full approval execution, AI endpoints and scenario simulations remain later milestones. Do not connect this build to live military systems or use it for operational decisions.
