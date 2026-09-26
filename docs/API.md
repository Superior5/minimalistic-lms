# API

The backend exposes JSON REST endpoints. Protected endpoints use `Authorization: Bearer <access-token>`. Authentication failures return 401, missing roles return 403, missing resources return 404, duplicate email returns 409, and DTO/parameter validation returns 400. Unexpected database details and stack traces are not returned as API contracts.

DTO validation strips no data silently: unknown fields are rejected. UUID path parameters are validated. Teacher lists use `page` (default 1), `limit` (default 20, maximum 100), optional `search`, and optional `isActive`, returning `items`, `page`, `limit`, `total`, and `totalPages`.

## Endpoint groups

### `/auth/*`

- `POST /auth/login` — public; accepts email/password and returns access token plus safe user data. Invalid email and password share the same error.
- `GET /auth/me` — bearer JWT; returns current database-backed user identity and roles.
- `POST /auth/change-password` — bearer JWT; accepts current password and a new password of at least 8 characters.

### `/admin/*`

Every endpoint below requires a valid JWT and current ADMIN role.

- `POST /admin/teachers` — creates a teacher atomically; 201 response returns safe user data and a one-time temporary password.
- `GET /admin/teachers` — paginated/searchable teacher list.
- `GET /admin/teachers/:id` — teacher detail.
- `PATCH /admin/teachers/:id` — updates account/profile fields transactionally.
- `PATCH /admin/teachers/:id/status` — accepts `{ "isActive": boolean }`.
- `POST /admin/teachers/:id/reset-password` — returns a newly generated temporary password once.

Password hashes, soft-delete timestamps, and temporary passwords from earlier operations are never exposed by read endpoints.
