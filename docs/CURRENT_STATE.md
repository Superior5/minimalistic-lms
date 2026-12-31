# Current State

Last updated: 2026-12-31

## Implemented

### Stage 0 — Infrastructure

- NestJS 11 backend with environment-based configuration.
- Optional `LMS_BIND_HOST` for local-only API access. The [local setup](../backend/README.md#local-development-on-macos) uses separate PostgreSQL databases for development and HTTP tests.
- Global DTO validation with whitelist, rejection of unknown fields, and transformation.
- PostgreSQL connection through TypeORM with `synchronize: false`.

### Database

- CLI DataSource and scripts for migration create/generate/run/revert/show.
- Reversible initial migration for `users`, `roles`, `user_roles`, `teacher_profiles`, and `student_profiles`.
- Idempotent seed for base roles and optional initial admin bootstrap.

### Stages 1 and 1.1 — Authentication and authorization

- Password hashing with Argon2id.
- JWT login, current-user endpoint, and authenticated password change.
- JWT validation reloads active user state and current roles from the database.
- Stage 1.1 enforces temporary-password restrictions and rejects stale or unversioned JWTs. Password changes, resets and blocks revoke sessions. Migration `1797379200000-AuthTokenVersion` adds the version counter.
- `POST /auth/change-password` returns 401 `CURRENT_PASSWORD_INCORRECT` only for a wrong current password; missing, expired or revoked tokens and concurrent version conflicts stay generic 401 responses. Swagger and the OpenAPI snapshot document both cases.
- Typed role decorator and role guard.

### Users

- Shared User, Role, explicit UserRole, TeacherProfile, and StudentProfile entities.
- ADMIN-only teacher creation, listing, detail, editing, activation/blocking, and password reset.
- Teacher creation is atomic across User, profile, and role assignment.

### Stage 2 — Academic structure

- `1797379300000-AcademicStructure` adds AcademicYear, AcademicTerm, Group, GroupAcademicYear and StudentGroupMembership. PostgreSQL exclusion constraints require btree_gist.
- ADMIN manages academic years and terms. ADMIN and TEACHER can read the calendar. TEACHER manages personal groups and yearly states and reads rosters. See [calendar](modules/academic.md) and [groups](modules/groups.md).

### Stage 2.1 — Swagger and verification

- [OpenAPI](API.md) covers authentication, teacher administration, academic and group operations and the public root. Swagger UI and JSON are configurable.
- Local PostgreSQL 18 verification covered migration rollback and reapplication, schema comparison, concurrent writes, access controls, membership history and Swagger configuration. All 24 unit and 18 integration and HTTP tests passed. OpenAPI 3.0.0 validation covered 32 operations on 26 paths. Production was not tested.
- HTTP tests cover login, current identity, password changes, ADMIN-only teacher operations and denial of access after blocking or soft deletion. They require a separate seeded PostgreSQL database ending in `_test`. See [backend setup](../backend/README.md).

### Stage 3 — Students Management

- StudentsModule uses StudentsService for administration and scoped directories, StudentRegistrationService for new identities and explicit grants, MembershipService for enrollment and history changes, and RolloverService for preview and confirmation. No changed entities, migrations or configuration keys.
- [API inventory](API.md#student-management) lists the 17 new operations. ADMIN creates, lists, reads, edits, blocks and resets students and grants STUDENT. TEACHER lists students and reads detail and history through owned groups, enrolls, inspects, closes, transfers, restores and rolls over selected periods. The existing roster GET includes isActive.
- Teacher creation and reset now send no-store. Teacher and student email edits revoke sessions. Both management surfaces protect ADMIN email and password, prevent self-blocking and serialize competing blocks. A block preserves group history.
- [Global identity](modules/students.md) uses normalized email. Existing enrollment preserves credentials and profiles. [Group operations](modules/groups.md) preserve completed periods and allow simultaneous memberships. [Rollover](modules/academic-rollover.md) requires a closed source, the next registered year and explicit all-or-nothing selection of 1–500 periods.
- Local build, type check and lint passed. 31 unit tests and 44 HTTP and integration tests passed on isolated PostgreSQL, including 18 regression tests and 26 student tests. Eleven student tests cover concurrent operations, including competing administrator blocks. OpenAPI 3.0.0 validated with 49 operations on 40 paths. All three migrations are applied and schema comparison found no drift.

### Stage 3.1 — Frontend integration readiness

- The [browser contract](API.md#browser-integration-and-contract-ownership) uses an explicit origin allowlist. Local preflights for GET, POST and PATCH returned 204 with permission for http://127.0.0.1:5174 only. Chromium verified Bearer login, identity, PATCH, forced password change and re-login, readable 400/401/403/409/429 responses and denial of cross-origin reads from another port.
- The backend owns [openapi.json](api/openapi.json). The export and check commands run offline. Two exports matched byte-for-byte. The HTTP document matched the snapshot. Checks on a clean copy detected both route and DTO changes. The standalone workflow has been tested locally, pending a hosted run.
- Build, TypeScript, lint and 42 unit tests passed. All 53 HTTP and integration tests passed on three consecutive uncached runs against isolated PostgreSQL. Two earlier individual failures in the teacher reset and invalid group UUID tests did not reproduce consistently. Monitor subsequent runs.
- No changes to authentication rules, database structure or business routes. Before production rollout, verify the external proxy and assign one CORS owner. The planned production origin is https://lms.its-403.ru. Frontend F2/F2.1 now own generated types, nullable reference checks, session handling and authentication UI; see `docs/frontend/CURRENT_STATE.md`.

### Stage 4 — Subjects, courses and enrollment

- [ADR-013](decisions/ADR-013-subjects-courses-and-offerings.md) and [ADR-014](decisions/ADR-014-versioned-course-materials.md) define reusable teacher-owned courses, term-bound offerings, group links, unique per-student enrollment with immutable history, on-demand diff/sync and future immutable material versions. See [subjects and courses](modules/subjects-courses.md).
- Migration `1797379400000-SubjectsAndCourses` adds subjects, courses, offerings, group links, enrollments, enrollment status/manual-decision history, term closure columns and audit events. All foreign keys are `ON DELETE RESTRICT`; PostgreSQL enum/check/GiST constraints protect history and intervals.
- `backend/src/courses` implements `/admin/subjects`, shared `/subjects`, `/courses` scoped by centralized `CourseAccessPolicy`, offerings/status actions, group assignment/end/delete, manual enrollment status/override, enrollment diff/sync and `GET /student/courses`. `DELETE` was added to the CORS allowlist. Closed terms/years block mutating course data; term close/reopen is audited and blockers return `blockingOfferings`.
- Added unit tests for rules/access/DTO validation and PostgreSQL HTTP tests for RBAC, status transitions, term closure, group assignment, enrollment history/overrides, diff/sync transactions and closed-period guards. Rollover remains membership-only. Local verification: 49 unit tests, 59 HTTP/e2e tests, build, lint, OpenAPI export/check. Residual risks are listed in [subjects and courses](modules/subjects-courses.md#residual-risks).
- Local demo data for manual Stage 4 checks is generated by `npm run seed:demo`; accounts, scenarios and the ignored credentials file are described in [backend README](../backend/README.md#demo-data-for-local-development) and [subjects and courses](modules/subjects-courses.md#local-demo-data).

### F7.1 course workspaces

The [course API](API.md#stage-4--subjects-courses-and-enrollment) adds scoped owner and active offering summaries, prioritizes current offerings and supports student study periods. No database migration or permission change is required. TypeScript, scoped lint, 49 unit tests, 59 isolated HTTP and integration tests and the OpenAPI snapshot check passed locally.

### Stage 5 — Learning content backend

ADMIN and course owners can edit section drafts, save versioned lesson documents,
publish selected revisions to multiple offerings, preview published lessons and
restore a published section into a new draft. They can set navigation, release
lessons on a schedule and restrict archive access. Students read published
lessons and record progress under their own enrollment. Stage 5.5 adds
[versioned uploads and material delivery](API.md#material-files) via
private teacher libraries, course links, lesson blocks and standalone
offering publications. Stage 5.6 adds [lesson annotations](API.md#lesson-annotations),
private questions, discussions, replies and scoped historical lesson access. See [API](API.md#draft-course-outline)
and [delivery plan](modules/learning-content.md#backend-stage-5-delivery-plan).
Migrations 1797379500000, 1797379600000, 1797379700000, 1797379800000 and 1797379900000 are required. Local verification
passed build, type check, lint, 75 unit tests, 66 HTTP/integration tests and
OpenAPI validation (128 operations on 97 paths). On isolated PostgreSQL the second migration
passed rollback, reapplication, legacy snapshot backfill and protection against
rollback with stored documents. The delivery, file and annotation migrations passed rollback and reapplication. Schema comparison found no drift.

The final audit covered draft conflicts, publication isolation, release and
archive rules, file access and annotations. A regression test covers selection
past 120,000 UTF-16 units across v2 runs and rejects split surrogate pairs.
One HTTP run failed while appending a lesson in the delivery scenario.
Two subsequent full uncached runs passed without changes. The cause remains
unconfirmed. Freshly generated OpenAPI declarations compiled in isolation.
The frontend regenerated its checked-in types for Stage 5 during [F8 preparation](frontend/F8.md).

## Remaining work

- Email verification, student consent and independent registration are outside Stage 3. Enrollment attempts may reveal availability. The 60-attempt per minute quota is per actor and process.
- F8 A–E include initial editing, reading and libraries. Release management, progress UI, annotations, assignments, submissions, reviews, grades, gradebook and dashboard remain pending; ADR-014 defines the publication boundary.
- Access JWT is implemented; refresh tokens, password recovery, 2FA, and external identity providers are not.
- Rollover previews load the open roster. A shared table lock delays calendar writes during execution. After a conflict refresh the preview.

## Known limitations

- An isolated 401 during the existing group assignment test did not recur in
  three uncached course runs or the full HTTP suite. Its cause is unknown.
- File storage uses a private directory on one server. See [storage setup](../backend/README.md#private-material-storage)
  for size limits, backup scope and upload validation limits.

- The TypeORM schema comparison reports a pg deprecation warning about overlapping client queries. Review compatibility before upgrading to pg 9. The schema check itself passed.
- There is no refresh-token flow or token revocation list. Database checks immediately invalidate access for inactive or deleted users.
- A temporary password is returned once to the registering teacher or administrator. Only ADMIN can reset credentials for eligible accounts. Secure delivery is external.
- Database migration and seed require a configured PostgreSQL instance and are not run automatically on application startup.

## Current development stage

Stages 0, 1, 1.1, 2, 2.1, 3, 3.1, 4 and 5 are implemented. The [frontend](frontend/CURRENT_STATE.md) implements F7.1 course workflows and the first [F8 A–E integration](frontend/F8.md). [ADR-014](decisions/ADR-014-versioned-course-materials.md) defines immutable revisions and offering-specific publications. Authoring, section publication and student delivery APIs are available. Stage 5.6 covers annotations and discussions. Stage 5.2 supports [lesson documents v2](modules/lesson-document-v2.md) alongside v1. Follow the [F8 handoff](modules/f8-handoff.md) for the first teacher-to-student integration.
