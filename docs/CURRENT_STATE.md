# Current State

Last updated: 2026-12-16

## Implemented

### Infrastructure

- NestJS 11 backend with environment-based configuration.
- Optional `LMS_BIND_HOST` for local-only API access. The [local setup](../backend/README.md#local-development-on-macos) uses separate PostgreSQL databases for development and HTTP tests.
- Global DTO validation with whitelist, rejection of unknown fields, and transformation.
- PostgreSQL connection through TypeORM with `synchronize: false`.

### Database

- CLI DataSource and scripts for migration create/generate/run/revert/show.
- Reversible initial migration for `users`, `roles`, `user_roles`, `teacher_profiles`, and `student_profiles`.
- Idempotent seed for base roles and optional initial admin bootstrap.

### Authentication and authorization

- Password hashing with Argon2id.
- JWT login, current-user endpoint, and authenticated password change.
- JWT validation reloads active user state and current roles from the database.
- Stage 1.1 enforces temporary-password restrictions and rejects stale or unversioned JWTs. Password changes, resets and blocks revoke sessions. Migration `1797379200000-AuthTokenVersion` adds the version counter.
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

## Partially implemented

- StudentProfile exists as schema foundation, but student management and registration do not exist.
- Access JWT is implemented; refresh tokens, password recovery, 2FA, and external identity providers are not.
- Membership storage and read-only roster queries are implemented. Enrollment, transfers, reinstatement and graduation are pending.

## Not implemented yet

- Subjects, courses, modules, lessons, assignments, submissions, and reviews.
- File storage, journal, and dashboard.

## Known limitations

- The TypeORM schema comparison reports a pg deprecation warning about overlapping client queries. Review compatibility before upgrading to pg 9. The schema check itself passed.
- There is no refresh-token flow or token revocation list. Database checks immediately invalidate access for inactive or deleted users.
- A temporary password is returned once to an administrator; delivery by email is outside the current scope.
- Database migration and seed require a configured PostgreSQL instance and are not run automatically on application startup.

## Current development stage

Stages 0 (database), 1 (users, roles and auth), 1.1 (session security), 2 (academic structure) and 2.1 (OpenAPI and verification) are implemented. Stage 3 will add student management.
