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

## Request and response fields

Successful GET and PATCH requests return 200. POST requests return 201. Errors follow the NestJS exception format with `statusCode` and `message` (a string or validation messages).

- Login accepts `email` and `password`, returning `{ accessToken, user }`. The user contains `id`, `email`, `firstName`, `lastName`, `middleName`, `roles` and `mustChangePassword`. The current identity adds `isActive`.
- Password change accepts `currentPassword` and `newPassword` (8–200 characters), returning `{ message }`. An incorrect current password returns 401.
- Teacher creation requires `email`, `firstName` and `lastName`. Optional `middleName`, `department` and `position` allow null. Names allow up to 100 characters, department and position up to 255. PATCH accepts a subset of the same fields. Duplicate normalized email returns 409, including addresses reserved by soft-deleted accounts.
- Teacher detail, list items and both PATCH responses contain the current identity fields plus `createdAt`, `updatedAt` and `teacherProfile` with `department`, `position` and its own timestamps. Unknown teacher IDs return 404. Creation wraps the teacher in `{ user, temporaryPassword }`. Reset returns only `{ temporaryPassword }`.
