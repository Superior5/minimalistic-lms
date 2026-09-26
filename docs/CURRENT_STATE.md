# Current State

Last updated: 2026-09-22

## Implemented

### Infrastructure

- NestJS 11 backend with environment-based configuration.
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
- Typed role decorator and role guard.

### Users

- Shared User, Role, explicit UserRole, TeacherProfile, and StudentProfile entities.
- ADMIN-only teacher creation, listing, detail, editing, activation/blocking, and password reset.
- Teacher creation is atomic across User, profile, and role assignment.

## Partially implemented

- StudentProfile exists as schema foundation, but student management and registration do not exist.
- Access JWT is implemented; refresh tokens, password recovery, 2FA, and external identity providers are not.
- API contracts are documented in repository Markdown; Swagger/OpenAPI was not present and was not introduced in this stage.

## Not implemented yet

- AcademicYear, AcademicTerm, groups, yearly group membership, and student-group membership.
- Subjects, courses, modules, lessons, assignments, submissions, and reviews.
- File storage, journal, and dashboard.

## Known limitations

- There is no refresh-token flow or token revocation list. Database checks immediately invalidate access for inactive or deleted users.
- A temporary password is returned once to an administrator; delivery by email is outside the current scope.
- Database migration and seed require a configured PostgreSQL instance and are not run automatically on application startup.

## Current development stage

Stages 0 and 1 are implemented: Database/TypeORM/migrations and Users/Roles/Auth. The next planned block is academic years, terms, groups, yearly group records, and student memberships.
