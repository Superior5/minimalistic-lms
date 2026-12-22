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

A global AcademicYear contains AcademicTerms. Each Group belongs to one teacher. Its GroupAcademicYear records capture manually selected study years. Each StudentGroupMembership is one period for a global user who may also study with other teachers. Preserve records by appending or closing intervals. Never physically delete academic history or copy rosters automatically on rollover.

Group operations require object ownership in addition to role checks. A nested ID is valid only under its actual parent. JwtAuthGuard enforces mustChangePassword after authentication. The database tokenVersion invalidates issued JWTs. Swagger/OpenAPI is the detailed contract for public response shapes and access requirements.

Stage 4 separates reusable teacher-owned `Course` from term-bound `CourseOffering`. `CourseOfferingGroup` references `GroupAcademicYear`, while `CourseEnrollment` is unique per offering/student and keeps immutable status history plus manual decisions. Group assignment enrolls active members transactionally; later changes use on-demand diff and explicitly confirmed sync. `AcademicTerm` has explicit close/reopen audit state, and closed years block every child term. See [the Stage 4 specification](modules/subjects-courses.md), [ADR-013](decisions/ADR-013-subjects-courses-and-offerings.md) and [ADR-014](decisions/ADR-014-versioned-course-materials.md). Published material revisions remain immutable; section tables are deferred.

## Module boundaries

- `UsersModule` owns account entities and user lookup behavior.
- `AuthModule` owns passwords, JWT authentication, current-user context, and RBAC guards.
- `TeachersModule` owns ADMIN teacher-management use cases and transactions.
- `AcademicModule` owns the global calendar and its transitions.
- `GroupsModule` owns teacher groups, yearly states and roster reads.
- `SubjectsCoursesModule` (`backend/src/courses`) owns subjects, reusable courses, offerings, group links and course enrollments; course access checks are centralized in `CourseAccessPolicy`.
- `database/` owns shared connection configuration, CLI DataSource, migrations, and explicit seeds.

## Students and authorization

StudentsModule separates three responsibilities. User holds global identity, login and account status across all roles. StudentProfile belongs to one user and stores a student number and creator. StudentGroupMembership records one time interval in one annual group state. A student can have simultaneous periods with one or several teachers.

[Student registration](modules/students.md) uses normalized email. ADMIN can register without a group. TEACHER can register during enrollment in an owned group. Only ADMIN manages global student data. A teacher owns groups and has no ownership rights over accounts. Role guards establish permissions and membership queries restrict student reads to current or historical relationships under that teacher. Creator fields grant no authority.

StudentsService handles directories and administration. StudentRegistrationService shares account creation with enrollment. MembershipService uses the same ownership checks as GroupsModule. Transfers and restores append periods. RolloverService previews then revalidates the selected set on manual confirmation. Account and membership writes use one transaction per operation, including the entire rollover batch. See [identity](decisions/ADR-006-global-student-identity.md), [access and history](decisions/ADR-007-membership-access-and-history.md) and [rollover](decisions/ADR-008-manual-academic-rollover.md).

## Browser boundary and API contract

Nest configures CORS before route registration via backend/src/common/cors.ts. Each environment has one policy owner. If an external proxy owns CORS, disable app-level CORS there. An allowed browser origin still needs the same JWT, roles and object permissions. See [browser integration](API.md#browser-integration-and-contract-ownership).

Runtime Swagger and the offline exporter share createOpenApiDocument, including enrollment schema adjustments. The exporter compiles the application module with a disconnected TypeORM DataSource and disposable bootstrap values. It validates a copy with external resolution disabled and preserves references in the published file. Sorting object keys recursively preserves array order. The snapshot uses UTF-8, two-space indentation, LF and one final newline. The backend owns the snapshot and checks it against both offline generation and the HTTP representation.
