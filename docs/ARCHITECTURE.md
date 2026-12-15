# Architecture

## Users, roles, and profiles

All ADMIN, TEACHER, and STUDENT accounts use one `User` authentication entity. Roles are records and assignments follow `User -> UserRole -> Role`; no single `users.role` column defines authorization. The explicit junction supports multiple roles for one person and can gain domain attributes later.

Role-specific data belongs in one-to-zero-or-one `TeacherProfile` and `StudentProfile` records. Authentication therefore stays centralized without forcing unrelated profile data into every account.

## Database conventions

PostgreSQL is accessed through TypeORM. Application properties are camelCase and physical names are snake_case. Primary domain identifiers are UUIDs; timestamps are `TIMESTAMPTZ`; flags are booleans. Production and development use `synchronize: false`; every physical schema change is a reviewed TypeORM migration.

Domain-significant many-to-many relations use explicit junction entities. `UserRole` is the first example; future `CourseTeacher` and `CourseGroup` relations should follow the same rule where the association has domain meaning.

Keep explicit foreign key names in entity join columns aligned with migrations. Otherwise TypeORM can generate unnecessary constraint replacements. Check for schema differences against a freshly migrated database before adding new features.

Global DTO validation is registered through `APP_PIPE` in AppModule so the HTTP application and integration tests use the same validation rules.

## Historical data

The LMS must preserve the context in which teaching occurred. Future academic-period, group, course, submission, and review models should append or close historical records rather than rewrite past state. Detailed rules will be decided with those stages.

## Module boundaries

- `UsersModule` owns account entities and user lookup behavior.
- `AuthModule` owns passwords, JWT authentication, current-user context, and RBAC guards.
- `TeachersModule` owns ADMIN teacher-management use cases and transactions.
- `database/` owns shared connection configuration, CLI DataSource, migrations, and explicit seeds.
