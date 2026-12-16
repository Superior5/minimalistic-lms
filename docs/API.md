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

## OpenAPI and session policy

[Swagger UI](http://127.0.0.1:3100/api/docs) and [OpenAPI JSON](http://127.0.0.1:3100/api/docs-json) describe the detailed contract. Set `SWAGGER_ENABLED=true` to enable or `false` to disable. When unset only NODE_ENV=development enables the routes. In production leave them disabled unless an access-controlled proxy protects both routes and assets and blocks direct upstream access. Only then set both `SWAGGER_ENABLED=true` and `SWAGGER_BEHIND_PROXY=true`. The latter acknowledges external protection and does not implement it.

[Authentication](modules/auth.md) rejects old tokens with no version or a stale version (401). A successful change requires login again. [Teacher administration](modules/users.md) revokes all tokens on reset and blocking. A temporary password limits protected access to identity and password change. Handle 403 `PASSWORD_CHANGE_REQUIRED` separately from role denial.

## Calendar and groups

- [Calendar](modules/academic.md) reads under `/academic-years` and `/academic-terms` require ADMIN or TEACHER. Writes under `/admin/academic-years` and `/admin/academic-terms` require ADMIN.
- [Personal groups](modules/groups.md) and nested history and roster paths under `/teacher/groups` require TEACHER and ownership. ADMIN alone has no access. Missing, foreign or mismatched parent and child IDs return 404.
- Year, group and roster lists use the teacher pagination envelope. Group and roster filters default to ACTIVE. Term lists and annual history are ordered arrays.

Domain errors include `statusCode`, `message` and a stable `code`. Handle DTO validation separately. Some representative codes follow.

| Status | Codes |
|---|---|
| 400 | INVALID_DATE_RANGE, ACADEMIC_TERM_OUTSIDE_YEAR, GROUP_ADMISSION_CONFLICT, INVALID_DATA |
| 403 | PASSWORD_CHANGE_REQUIRED, TEACHER_PROFILE_REQUIRED |
| 404 | ACADEMIC_YEAR_NOT_FOUND, ACADEMIC_TERM_NOT_FOUND, GROUP_NOT_FOUND, GROUP_ACADEMIC_YEAR_NOT_FOUND |
| 409 | ACADEMIC_YEAR_ALREADY_EXISTS, ACADEMIC_YEAR_DATE_OVERLAP, ACTIVE_ACADEMIC_YEAR_EXISTS, INVALID_ACADEMIC_YEAR_STATUS_TRANSITION, ACADEMIC_YEAR_CLOSED, ACADEMIC_YEAR_DATES_LOCKED, ACADEMIC_TERM_NUMBER_EXISTS, ACADEMIC_TERM_DATE_OVERLAP |
| 409 | GROUP_CODE_ALREADY_EXISTS, GROUP_NOT_ACTIVE, GROUP_ADMISSION_CONFLICT (calendar edit), GROUP_ACADEMIC_YEAR_ALREADY_EXISTS, GROUP_ACADEMIC_YEAR_NOT_ACTIVE, GROUP_ACADEMIC_YEAR_HAS_MEMBERSHIPS, GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS, REFERENCE_CONFLICT, CONCURRENT_MODIFICATION |
