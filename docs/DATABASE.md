# Database

TypeORM entities and migrations are the physical-schema source of truth. This document explains the logical model.

```mermaid
erDiagram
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

The unique `uq_users_email` index prevents duplicate normalized addresses. A user has many UserRole rows and optionally one teacher and/or student profile.

## roles

Database-backed authorization roles with UUID primary key, unique indexed `code`, display `name`, and audit timestamps. Base seed values are ADMIN, TEACHER, and STUDENT. Deleting a role referenced by UserRole is restricted.

## user_roles

Explicit role assignment with its own UUID primary key and creation timestamp. `user_id` references users with `ON DELETE CASCADE`; `role_id` references roles with `ON DELETE RESTRICT`. The `(user_id, role_id)` pair is unique, and both foreign keys are indexed for joins.

## teacher_profiles

Optional teacher-specific data. `user_id` is both primary key and user foreign key, enforcing one profile per user; deletion of the user cascades. It stores nullable department and position. Nullable `created_by_user_id` references users with `ON DELETE SET NULL` and is indexed, preserving the profile if its creator is later removed.

## student_profiles

Optional student-specific foundation. `user_id` is both primary key and cascading user foreign key. It stores a nullable, non-unique student number. Nullable indexed `created_by_user_id` uses `ON DELETE SET NULL`. Student lifecycle and group membership are not implemented yet.
