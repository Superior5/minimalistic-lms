# Database

TypeORM entities and migrations are the physical-schema source of truth. This document explains the logical model.

## Implemented schema

```mermaid
erDiagram
    ACADEMIC_YEARS ||--o{ ACADEMIC_TERMS : contains
    USERS ||--o{ GROUPS : owns
    USERS ||--o{ GROUPS : creates
    GROUPS ||--o{ GROUP_ACADEMIC_YEARS : history
    ACADEMIC_YEARS ||--o{ GROUP_ACADEMIC_YEARS : calendar
    GROUP_ACADEMIC_YEARS ||--o{ STUDENT_GROUP_MEMBERSHIPS : roster
    USERS ||--o{ STUDENT_GROUP_MEMBERSHIPS : studies
    USERS ||--o{ STUDENT_GROUP_MEMBERSHIPS : registers
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigns
    USERS ||--o| TEACHER_PROFILES : has
    USERS ||--o| STUDENT_PROFILES : has
    USERS o|--o{ TEACHER_PROFILES : created_by
    USERS o|--o{ STUDENT_PROFILES : created_by
```

The initial migration `InitialUsersAndAuth1727000000000` uses `uuid-ossp` for generated IDs. The extension must be available and either installed or installable by the migration role. Reverting drops the five domain tables with their data and leaves the shared extension in place. All audit timestamps use `TIMESTAMPTZ`.

## users

Shared authentication record for every kind of user. Its UUID `id` is the primary key. Important fields are normalized unique `email`, `password_hash`, names, `is_active`, `must_change_password`, `last_login_at`, audit timestamps, and nullable `deleted_at`. Soft delete is enabled. The password hash is excluded from normal entity selects.

`token_version INTEGER NOT NULL DEFAULT 0` has a nonnegative check. The authentication layer compares it with the signed version to revoke all sessions for one account.

The unique `uq_users_email` index prevents duplicate normalized addresses. A user has many UserRole rows and optionally one teacher and/or student profile.

## roles

Database-backed authorization roles with UUID primary key, unique indexed `code`, display `name`, and audit timestamps. Base seed values are ADMIN, TEACHER, and STUDENT. Deleting a role referenced by UserRole is restricted.

## user_roles

Explicit role assignment with its own UUID primary key and creation timestamp. `user_id` references users with `ON DELETE CASCADE`; `role_id` references roles with `ON DELETE RESTRICT`. The `(user_id, role_id)` pair is unique, and both foreign keys are indexed for joins.

## teacher_profiles

Optional teacher-specific data. `user_id` is both primary key and user foreign key, enforcing one profile per user; deletion of the user cascades. It stores nullable department and position. Nullable `created_by_user_id` references users with `ON DELETE SET NULL` and is indexed, preserving the profile if its creator is later removed.

## student_profiles

One profile per student. `user_id` is the primary key and cascading user foreign key. The student number is nullable and non-unique. Nullable indexed `created_by_user_id` uses ON DELETE SET NULL. Memberships reference the shared user.

## Academic tables

All five tables have a generated UUID primary key `id`, plus `created_at` and `updated_at` (TIMESTAMPTZ, default now). Every field is NOT NULL unless marked nullable. Every foreign key below is a UUID with ON DELETE RESTRICT and references the target primary key. Foreign keys are many-to-one as shown above. Only audit fields, IDs and the statuses described below have defaults.

| Table and purpose | Additional columns | PostgreSQL enforcement and indexes |
|---|---|---|
| `academic_years` global calendar | `name` varchar(20), `start_date` and `end_date` DATE, `status` academic_year_status (PLANNED by default, ACTIVE, CLOSED) | Unique name, end after start, unique status for ACTIVE only, GiST exclusion on inclusive daterange across all years |
| `academic_terms` semester | `academic_year_id` → academic_years, `number` smallint, `name` varchar(100), `start_date` and `end_date` DATE | Positive number, unique (academic_year_id, number), end after start, inclusive daterange exclusion per year |
| `groups` permanent teacher group | `owner_teacher_id` and `created_by_user_id` → users, `code` varchar(50), `name` varchar(255), `admission_year` smallint, nullable `description` text and `deleted_at` TIMESTAMPTZ, `status` group_status | Admission 1900–2200, unique (owner_teacher_id, code) across all statuses including soft deletion, indexes on (owner_teacher_id, status) and creator |
| `group_academic_years` annual snapshot | `group_id` → groups, `academic_year_id` → academic_years, `study_year` smallint, `status` group_academic_year_status | Positive study year, unique (group_id, academic_year_id), index on academic_year_id |
| `student_group_memberships` historical interval | `student_id` and `created_by_user_id` → users, `group_academic_year_id` → group_academic_years, `joined_at` and nullable `left_at` TIMESTAMPTZ, `status` student_group_membership_status | Indexes on student, creator and (group_academic_year_id, status). Unique (student_id, group_academic_year_id) where left_at is null. GiST excludes overlapping tstzrange values for the same pair |

Both group enums have ACTIVE (default), ARCHIVED and GRADUATED. Membership status is ACTIVE (default), TRANSFERRED, EXPELLED, GRADUATED, ACADEMIC_LEAVE or COMPLETED. Checks require a null end exactly for ACTIVE and a strictly later end otherwise. Half-open intervals `[joined_at,left_at)` permit adjacent periods. A null upper bound extends indefinitely. No global limit applies to simultaneous memberships.

Stage 3 uses existing entities and migrations without schema, index or constraint changes. PostgreSQL enforces the keys, checks and exclusions above. Services normalize email, check the STUDENT role, profile and account state before opening periods, enforce ownership and calendar compatibility, and preserve completed history. They lock group and state before writes. joinedAt starts the period and leftAt is the exclusive end. Transfer and rollover share one timestamp across closing and opening. See [locking and rollover](modules/academic-rollover.md).

Stage 4 schema additions and invariants are listed in [subjects and courses](modules/subjects-courses.md). Existing tables are affected only by the `academic_terms` closure columns and audit events; all new historical foreign keys use `ON DELETE RESTRICT` and no historical records are cascade-deleted.

## Migration prerequisites and rollback

Apply `1797379200000-AuthTokenVersion` before `1797379300000-AcademicStructure`. Provision `btree_gist` explicitly before the latter for equality on UUIDs in composite GiST exclusions. Application and CLI disable implicit extension installation. The existing initial migration still handles uuid-ossp. The academic rollback drops all five new tables and four enum types, preserving extensions. Rolling back auth drops the counter and loses revocation history. Exercise rollback only on disposable databases. Restore a verified backup and rotate signing credentials if revocation history is lost.

## Stage 4 schema

Stage 4 is documented in [subjects and courses](modules/subjects-courses.md) and ADR-013/014. Migration `1797379400000-SubjectsAndCourses` adds:

- `academic_terms.closed_at`, `closed_by_user_id` and `academic_term_status_events`;
- `subjects`, `courses`, `course_offerings`, `course_offering_groups`;
- `course_enrollments` unique by `(course_offering_id, student_id)`;
- append-only `course_enrollment_status_events` and `course_enrollment_manual_decisions`.

`Course` is reusable and has no direct term reference; `CourseOffering` references `AcademicTerm`; `CourseOfferingGroup` references `GroupAcademicYear`. All new foreign keys use `ON DELETE RESTRICT`, and PostgreSQL enum types/check constraints enforce statuses, archive metadata, hours/credits and group-link intervals. Section/revision material tables remain deferred to the learning-content stage (ADR-014).
