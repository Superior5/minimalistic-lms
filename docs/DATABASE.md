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

`Course` is reusable and has no direct term reference; `CourseOffering` references `AcademicTerm`; `CourseOfferingGroup` references `GroupAcademicYear`. All new foreign keys use `ON DELETE RESTRICT`, and PostgreSQL enum types/check constraints enforce statuses, archive metadata, hours/credits and group-link intervals.

## Draft course outline

Migration `1797379500000-CourseOutline` adds `course_sections` with unique
positions per course and `course_section_revisions` with unique revision
numbers per section. A revision records author, title, optional description
and ordered JSONB lesson references (UUID and title). The latest revision
is the draft.
Reverting drops both tables and their outline history.

Migration `1797379600000-LessonDocuments` backfills `course_lessons` from
distinct lesson UUIDs across all snapshots, including removed lessons.
`lesson_document_versions` stores immutable JSONB documents by lesson.
The embedded `schemaVersion` selects v1 or v2. Both share the same column.
Saving v2 leaves existing revisions unchanged and requires no data migration.
Each lesson entry can pin a documentId. Its absence means an empty v1
document, including for all pre-migration snapshots. The service validates
the version against the lesson ID when reading. JSONB references have no
database foreign key, so versions must never be purged independently.

`section_publications` links offering, revision and publisher via RESTRICT
foreign keys. The section follows from the revision. The application
validates that both parents belong to the same course. A database sequence
orders events even when timestamps tie. Rollback refuses to drop stored
versions or publications. With both tables empty it drops the three new
tables and preserves the earlier outline snapshots for reapplication.

## Lesson delivery

Migration `1797379700000-LessonDelivery` adds delivery start and end times
and archive restrictions to course_offerings. First activation records the
start. Completion records the end, reopening clears the end and archiving
preserves it. For existing ACTIVE and COMPLETED offerings the migration
approximates start with created_at and completion with updated_at.
Old ARCHIVED rows lack evidence distinguishing completed offerings from
archived drafts. They remain unavailable to students pending verified
historical dates. Demo data uses the synthetic term boundaries.

- section_publications.releases is a JSONB selection with optional opening
  instants. SQL NULL releases the whole revision and [] withdraws it.
- course_navigation_versions records course settings in sequence order.
  The initial settings are sequential access and numbering disabled.
- lesson_completions is unique by enrollment and stable lesson UUID. Each
  row references the publication used for the first completion. Republishing
  and temporary exclusion from the outline preserve this record.

Rollback refuses to drop progress, navigation history, explicit release
selections or configured archive restrictions. Otherwise it removes the new
tables, indexes and columns, including delivery transition timestamps.

## Versioned files and libraries

Migration `1797379800000-MaterialFiles` adds four tables with RESTRICT
references, UUID keys and TIMESTAMPTZ timestamps.

- library_files belongs to a teacher account.
- file_versions has a unique version number per logical file. Its UUID
  identifies the bytes in private storage. Metadata includes original name,
  category, media type and positive bigint size for 2 GiB files.
- course_resources links one course and one exact version uniquely. JSONB
  lesson references are validated against these persistent links on save.
- resource_publications records offering, resource, publisher and visibility.
  For each resource the latest event by sequence at the reader's cutoff wins.

Rollback refuses to drop the schema while a library file exists. Back up
the storage directory with the database, including old versions needed for
published revisions and archive access.

## Lesson annotations

Migration `1797379900000-LessonAnnotations` adds discussions_enabled to
course_offerings (default true) and creates three tables with UUID identifiers,
TIMESTAMPTZ timestamps and RESTRICT foreign keys.

- personal_marks stores an optional note and mark_color for a bookmark.
- lesson_threads records QUESTION or DISCUSSION and the opening message.
- thread_replies stores the parent thread, author and reply text.

Marks and threads reference enrollment, lesson and section publication.
The publication pins the section revision. Each row records a block UUID
(which can identify a nested element in v2)
and either two ordered, nonnegative offsets or two nulls. The service validates
the block and UTF-16 boundaries against the pinned JSONB document. Indexes
cover enrollment, publication and reply ordering. Rollback refuses to discard
marks, threads or a disabled discussion setting.
