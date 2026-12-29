# API

The backend exposes JSON REST endpoints. Protected endpoints use `Authorization: Bearer <access-token>`. Authentication failures return 401, missing roles return 403, missing resources return 404, duplicate email returns 409, and DTO/parameter validation returns 400. Unexpected database details and stack traces are not returned as API contracts.

DTO validation strips no data silently: unknown fields are rejected. UUID path parameters are validated. Teacher lists use `page` (default 1), `limit` (default 20, maximum 100), optional `search`, and optional `isActive`, returning `items`, `page`, `limit`, `total`, and `totalPages`.

## Endpoint groups

### `/auth/*`

- `POST /auth/login` — public; accepts email/password and returns access token plus safe user data. Invalid email and password share the same error.
- `GET /auth/me` — bearer JWT; returns current database-backed user identity and roles.
- `POST /auth/change-password` — bearer JWT; accepts current password and a new password of at least 8 characters. An incorrect current password returns 401 with `code: "CURRENT_PASSWORD_INCORRECT"` and keeps the session valid. Missing, expired, invalid or revoked JWTs and concurrent password-version conflicts return 401 without that code; clear the session on those responses.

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

## Stage 4 — subjects, courses and enrollment

F7.1 extends the read models without changing the write contract.

- `GET /courses` returns `CourseListItem` rows with `ownerName` and `openOfferings` containing an ID, display name and active student count for each ACTIVE offering. Course detail and mutation responses retain `CourseView`.
- Offering lists prioritize ACTIVE offerings in the current term, then other ACTIVE offerings, drafts and history before pagination.
- `GET /student/courses` accepts optional `period=current|upcoming|archive` alongside the enrollment status filter. See [period rules](modules/subjects-courses.md#workspace-read-models).

Detailed rules and error codes are in [subjects and courses](modules/subjects-courses.md). All routes require bearer authentication.

- `ADMIN` manages `/admin/subjects`; `ADMIN`/`TEACHER` read `/subjects` and `/subjects/:subjectId`.
- `/courses` lists courses scoped to the owner for `TEACHER` and all courses for `ADMIN`. `POST /courses` requires an active `TEACHER` role (including `ADMIN + TEACHER`); ADMIN-only gets `403 TEACHER_ROLE_REQUIRED`. Course actions are `/activate`, `/archive`, `/restore`. Archive is refused with `409 COURSE_HAS_OFFERINGS` while `DRAFT`/`ACTIVE` offerings exist; `subjectId` is locked after the first offering (`409 COURSE_SUBJECT_LOCKED`).
- `/courses/:courseId/offerings` creates/reads/edits offerings and exposes `/activate`, `/complete`, `/archive`, `/reopen`. Offerings validate optional stream code uniqueness, `academicHours` 1–5000, `credits` 0.01–100 and unique `assessmentTypes` from the enum.
- `/courses/:courseId/offerings/:offeringId/groups` assigns/list group links; `PATCH .../groups/:linkId/end` records end date, actor and reason; `DELETE .../groups/:linkId` deletes only in an open period with no attributable history.
- `/courses/:courseId/offerings/:offeringId/enrollments` lists, manually adds, changes status (`PATCH .../:enrollmentId/status`) and clears manual override (`DELETE .../:enrollmentId/override`). `GET .../enrollment-diff` computes group/override-based additions/removals; `POST .../enrollment-sync` applies explicitly selected items transactionally with `confirm: true`.
- `STUDENT` uses `GET /student/courses` for own current and historical enrollments.
- Closed terms/years return `409 ACADEMIC_TERM_CLOSED`/`ACADEMIC_YEAR_CLOSED` for offering, group-link, enrollment and sync mutations. Enrollment history is append-only; no delete endpoint exists.

## OpenAPI and session policy

[Swagger UI](http://127.0.0.1:3100/api/docs) and [OpenAPI JSON](http://127.0.0.1:3100/api/docs-json) describe the detailed contract. Set `SWAGGER_ENABLED=true` to enable or `false` to disable. When unset only NODE_ENV=development enables the routes. In production leave them disabled unless an access-controlled proxy protects both routes and assets and blocks direct upstream access. Only then set both `SWAGGER_ENABLED=true` and `SWAGGER_BEHIND_PROXY=true`. The latter acknowledges external protection and does not implement it.

[Authentication](modules/auth.md) rejects old tokens with no version or a stale version (401). A successful change requires login again. [Teacher administration](modules/users.md) revokes all tokens on reset and blocking. A temporary password limits protected access to identity and password change. Handle 403 `PASSWORD_CHANGE_REQUIRED` separately from role denial.

## Calendar and groups

- [Calendar](modules/academic.md) reads under `/academic-years` and `/academic-terms` require ADMIN or TEACHER. Writes under `/admin/academic-years` and `/admin/academic-terms` require ADMIN. Term views include `closedAt`/`closedById`; `PATCH /admin/academic-terms/:id/close` and `/reopen` manage explicit term closure with audit reasons. Closing is refused with `409 ACADEMIC_TERM_HAS_OFFERINGS` and `blockingOfferings` while `DRAFT`/`ACTIVE` offerings exist; closing a year with open offerings returns `ACADEMIC_YEAR_HAS_OFFERINGS`.
- [Personal groups](modules/groups.md) and nested history and roster paths under `/teacher/groups` require TEACHER and ownership. ADMIN alone has no access. Missing, foreign or mismatched parent and child IDs return 404.
- Year, group and roster lists use the teacher pagination envelope. Group and roster filters default to ACTIVE. Term lists and annual history are ordered arrays.

Domain errors include `statusCode`, `message` and a stable `code`. Handle DTO validation separately. Some representative codes follow.

| Status | Codes                                                                                                                                                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | INVALID_DATE_RANGE, ACADEMIC_TERM_OUTSIDE_YEAR, GROUP_ADMISSION_CONFLICT, INVALID_DATA                                                                                                                                                                                                |
| 403    | PASSWORD_CHANGE_REQUIRED, TEACHER_PROFILE_REQUIRED                                                                                                                                                                                                                                    |
| 404    | ACADEMIC_YEAR_NOT_FOUND, ACADEMIC_TERM_NOT_FOUND, GROUP_NOT_FOUND, GROUP_ACADEMIC_YEAR_NOT_FOUND                                                                                                                                                                                      |
| 409    | ACADEMIC_YEAR_ALREADY_EXISTS, ACADEMIC_YEAR_DATE_OVERLAP, ACTIVE_ACADEMIC_YEAR_EXISTS, INVALID_ACADEMIC_YEAR_STATUS_TRANSITION, ACADEMIC_YEAR_CLOSED, ACADEMIC_YEAR_DATES_LOCKED, ACADEMIC_TERM_NUMBER_EXISTS, ACADEMIC_TERM_DATE_OVERLAP                                             |
| 409    | GROUP_CODE_ALREADY_EXISTS, GROUP_NOT_ACTIVE, GROUP_ADMISSION_CONFLICT (calendar edit), GROUP_ACADEMIC_YEAR_ALREADY_EXISTS, GROUP_ACADEMIC_YEAR_NOT_ACTIVE, GROUP_ACADEMIC_YEAR_HAS_MEMBERSHIPS, GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS, REFERENCE_CONFLICT, CONCURRENT_MODIFICATION |

## Student management

All routes require bearer authentication. ADMIN operations are global. TEACHER access requires an owned group relationship, including historical periods for detail and history. Student lists use the pagination envelope above, search names, email or student number and accept isActive. Teacher lists also accept groupId, academicYearId, groupAcademicYearId and membershipStatus (default ACTIVE) on the same period. History accepts groupId, academicYearId and status with no status default.

| Role    | Method and path                                | Behavior                                                 |
| ------- | ---------------------------------------------- | -------------------------------------------------------- |
| ADMIN   | POST /admin/students                           | Create without membership and issue a temporary password |
| ADMIN   | GET /admin/students                            | List students                                            |
| ADMIN   | GET or PATCH /admin/students/:studentId        | Read or edit global identity and profile                 |
| ADMIN   | PATCH /admin/students/:studentId/status        | Block or reactivate across roles                         |
| ADMIN   | POST /admin/students/:studentId/reset-password | Rotate temporary credential and revoke JWTs              |
| ADMIN   | POST /admin/users/:userId/student-role         | Add STUDENT or supply a missing profile                  |
| TEACHER | GET /teacher/students                          | Distinct students in owned groups                        |
| TEACHER | GET /teacher/students/:studentId               | Limited identity                                         |
| TEACHER | GET /teacher/students/:studentId/memberships   | Owned periods only                                       |

The following TEACHER paths are relative to `/teacher/groups/:groupId/academic-years/:groupYearId`. For rollover the last parameter is named sourceGroupYearId.

| Method and suffix                        | Behavior                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| GET /students                            | Roster includes account isActive                                                                          |
| POST /students                           | CREATE_NEW takes identity fields and issues a temporary password once. EXISTING takes only mode and email |
| GET /memberships/:membershipId           | Read one owned period                                                                                     |
| POST /memberships/:membershipId/close    | End an open period                                                                                        |
| POST /memberships/:membershipId/transfer | Move between owned groups in the same year                                                                |
| POST /memberships/:membershipId/restore  | Append a new interval                                                                                     |
| GET /rollover-preview                    | Inspect targetGroupAcademicYearId without writes                                                          |
| POST /rollover                           | Submit targetGroupAcademicYearId, confirm true and 1–500 unique membershipIds. All or nothing             |

Teacher and student creation and resets send no-store. Never log or persist temporary credentials. A normalized email change revokes sessions. See [students](modules/students.md), [groups](modules/groups.md), [privileged account rules](modules/users.md) and [rollover](modules/academic-rollover.md).

| Status | Domain codes                                                                                                                                              |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 403    | ADMIN_ACCOUNT_PROTECTED                                                                                                                                   |
| 404    | USER_NOT_FOUND, STUDENT_NOT_FOUND, MEMBERSHIP_NOT_FOUND or a parent path error                                                                            |
| 409    | STUDENT_EMAIL_ALREADY_EXISTS, STUDENT_ACCOUNT_UNAVAILABLE, STUDENT_PROFILE_INVALID                                                                        |
| 409    | MEMBERSHIP_ALREADY_EXISTS, MEMBERSHIP_ALREADY_OPEN, MEMBERSHIP_PERIOD_OVERLAP, MEMBERSHIP_TIME_CONFLICT, MEMBERSHIP_ALREADY_CLOSED, MEMBERSHIP_NOT_CLOSED |
| 409    | INVALID_TRANSFER_TARGET, TRANSFER_ACADEMIC_YEAR_MISMATCH, TRANSFER_TARGET_MEMBERSHIP_EXISTS                                                               |
| 409    | SOURCE_ACADEMIC_YEAR_NOT_CLOSED, INVALID_ROLLOVER_TARGET, ROLLOVER_TARGET_NOT_AVAILABLE, ROLLOVER_MEMBERSHIP_CONFLICT                                     |
| 429    | REGISTRATION_RATE_LIMIT                                                                                                                                   |

On a rollover conflict refresh the preview. Conflicts may include membershipId and reason for authorized periods only. An inaccessible selection returns a generic conflict.

## Browser integration and contract ownership

Use the [backend-owned OpenAPI snapshot](api/openapi.json) from the same revision. The base URL is `http://127.0.0.1:3100` locally and planned as `https://api.its-403.ru` in production. Business paths start at the root. Only documentation uses /api/docs and /api/docs-json. Frontend owns type generation, type checks, the HTTP client and query integration. The [backend instructions](../backend/README.md#openapi-snapshot) cover export and verification.

The agreed development origin is `http://127.0.0.1:5174`. Production uses `https://lms.its-403.ru` subject to a separate proxy check. Nest accepts exact origins from CORS_ALLOWED_ORIGINS. The allowlist covers GET, POST, PATCH, DELETE and OPTIONS with Authorization and Content-Type. Successful preflights return 204 with a 600-second lifetime. Browser requests use explicit Bearer tokens without cookies. A disallowed origin receives no Access-Control-Allow-Origin permission. A preflight status alone does not establish access.

On 401, discard a revoked token. On 403, handle PASSWORD_CHANGE_REQUIRED separately from insufficient permissions. Follow [the forced-change flow](modules/auth.md) and log in again. ApiError.code stays optional and open-ended. Validation messages may be arrays. Both registration operations describe their 429 bodies and REGISTRATION_RATE_LIMIT. GroupView.currentAcademicYear and Candidate.student retain nullable allOf references; frontend F2 verifies the generated types allow null in `frontend/src/shared/api/contract.test.ts`.
