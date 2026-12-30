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

Stage 4 separates reusable teacher-owned `Course` from term-bound `CourseOffering`. `CourseOfferingGroup` references `GroupAcademicYear`, while `CourseEnrollment` is unique per offering/student and keeps immutable status history plus manual decisions. Group assignment enrolls active members transactionally; later changes use on-demand diff and explicitly confirmed sync. `AcademicTerm` has explicit close/reopen audit state, and closed years block every child term. See [the Stage 4 specification](modules/subjects-courses.md), [ADR-013](decisions/ADR-013-subjects-courses-and-offerings.md) and [ADR-014](decisions/ADR-014-versioned-course-materials.md). Stage 5 adds section revisions and publication events.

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

## Draft course outline

CoursesModule registers the [content controller and services](../backend/src/content/).
CourseAccessPolicy scopes every authoring operation. Writers lock the parent
course before reading the latest section revision. An append uses the latest
state under lock. Edits and restores also compare the supplied base revision.
Lesson authoring accepts v1 and [v2](modules/lesson-document-v2.md).
The lesson PATCH parser bounds request size and JSON depth before DTO
transformation. The v2 validator and Swagger share structural schemas.
Application checks enforce unique IDs, typed references and limits across
the tree. Media access checks and annotation anchors use the same traversal.

Each changed document creates an immutable lesson version in the same transaction
as its referencing section revision. Outlines omit document IDs and bodies.

PublicationService locks the course, selected offerings in UUID order and
their calendar periods using the existing open-period guard. Each offering
gets a separate append-only publication referencing a saved revision.
The greatest publication sequence for an offering and section identifies
its current snapshot. Restoring copies references into a new draft and
never modifies publication history.

## Student delivery and progress

DeliveryService scopes all requests to the authenticated student's enrollment.
Reads use one repeatable-read snapshot. The latest publication per section
at the access cutoff supplies both lesson order and selection. Hidden lessons
are filtered before computing prerequisites or percentages. Body lookup only
occurs after authorization and uses both the stable lesson ID and version ID.
An enrollment or offering completion fixes the archive cutoff at the earlier
event. Later opening dates stay locked. Archive limits are checked against
the current time. Calendar dates alone never transition delivery state.

Completion takes shared course and offering locks, checks the open period
and locks the enrollment for update. It rechecks access and publication
identity, records the first completion and returns updated progress in one
transaction. The shared locks allow different students to progress concurrently.
Enrollment status changes remain explicit Stage 4 operations.

## Material storage and access

FileStore streams request bytes into an exclusively created private file named
by a random UUID. FilesService commits version metadata after the upload and
serializes concurrent replacements on the logical file. This keeps database
transactions short. Failed uploads or rejected metadata writes remove the
new bytes. A process crash between storage and commit can leave an orphan.
There is no automatic garbage collection.

Course links grant authoring access. Lesson documents pin only versions
already linked to the course. Students download through a checked lesson
or a separately published offering resource. Both use DeliveryService to
check ownership of the enrollment and compute the archive cutoff. Range
requests follow the same checks. A private file name or version UUID on its
own never authorizes a read. No static route serves the storage directory.

## Personal annotations and conversations

AnnotationsService uses DeliveryService for student ownership, release,
progress locks and archive cutoffs. Personal writes lock the course, offering
and enrollment while permitting eligible archive readers to maintain notes.
Conversation writes additionally require active study and an open calendar.
Teacher inbox access requires the owning TEACHER, including for multi-role
users. Personal marks have no teacher endpoint. Thread visibility is applied
before pagination, counting and lookup of individual replies.

A referenced publication must belong to the same offering and section and be
within the access window. Superseded snapshots require a mark or visible thread.
Historical reads and file downloads also check that the stable lesson is still
accessible. Republishing never rewrites an annotation or moves a selection.
