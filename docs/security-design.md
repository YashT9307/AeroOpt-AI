# Security design baseline

- Passwords will be hashed with a modern password hashing algorithm in Phase 2.
- Access tokens will be short-lived; refresh token rotation and revocation will be implemented in Phase 2.
- Roles: system_admin, data_manager, analyst, viewer, auditor.
- Authorization will be enforced on the server for every protected route.
- Input validation, rate limits, secure headers and safe error responses are required.
- Audit records will be append-oriented and hash-linked where practical.
- AI predictions cannot approve or execute administrative changes.
- Use synthetic data only; do not import sensitive or operational datasets.
