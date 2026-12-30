# Subjects, courses and offerings (Stage 4)

Status: implemented.

This document is the Stage 4 contract and implementation summary. Architectural
decisions are in [ADR-013](../decisions/ADR-013-subjects-courses-and-offerings.md) and
[ADR-014](../decisions/ADR-014-versioned-course-materials.md). Code, migration
`1797379400000-SubjectsAndCourses`, and the OpenAPI snapshot are authoritative.

## Scope

Stage 4 adds:

- the global `Subject` catalog;
- reusable teacher-owned `Course` records;
- term-bound `CourseOffering` deliveries;
- `CourseOfferingGroup` assignments through `GroupAcademicYear`;
- `CourseEnrollment` with immutable status history;
- on-demand `enrollment-diff` and explicitly confirmed `enrollment-sync`;
- explicit `AcademicTerm` close/reopen with audit history;
- a read-only student list of own courses;
- Swagger/OpenAPI and unit/e2e/documentation updates.

Out of scope: lessons, sections, materials, assignments, submissions, reviews, grades,
gradebook, dashboard, refresh tokens, password recovery and bulk rollover reassignment.
ADR-014 defines the publication boundary. [Stage 5](learning-content.md) adds
section revisions and publication records separately from Stage 4.

## Existing-module changes

### AcademicModule

Add to `academic_terms`:

- `closed_at TIMESTAMPTZ NULL`;
- `closed_by_user_id UUID NULL REFERENCES users(id) ON DELETE RESTRICT`;
- check `(closed_at IS NULL) = (closed_by_user_id IS NULL)`.

Add append-only `academic_term_status_events`:

- `id`, `academic_term_id`, `action` (`CLOSED`/`REOPENED`), `actor_user_id`,
  `occurred_at`, `reason` (required and non-empty for `REOPENED`, optional for `CLOSED`).

Rules:

- `AcademicYear.status = CLOSED` blocks all child terms, including close/reopen.
- `AcademicTerm` is effectively closed when its year is `CLOSED` or `closed_at` is set.
- Dates never change status automatically.
- ADMIN closes a term; refused with `DRAFT` or `ACTIVE` offerings in that term and a
  structured `ACADEMIC_TERM_HAS_OFFERINGS` conflict listing them.
- ADMIN reopens a closed term only while its year is not `CLOSED`, with a mandatory
  reason. Reopen clears current `closed_at`/`closed_by_user_id` and appends an audit row.
- Closed terms block offering create/update/transitions, group assignment/end/delete,
  enrollment create/status/override/sync, and term metadata edits until reopened.
- Year close refuses `DRAFT`/`ACTIVE` offerings across child terms with
  `ACADEMIC_YEAR_HAS_OFFERINGS` and the same blocking list, and continues to freeze
  calendar edits.

API: `PATCH /admin/academic-terms/:id/close` and
`PATCH /admin/academic-terms/:id/reopen`; term views expose `closedAt` and `closedById`.

### GroupsModule

No group/membership write behavior changes. Course code reads active memberships when
assigning a group and computes enrollment grounds. Rollover remains untouched and never
creates or modifies course data.

### CORS

`DELETE` is in the CORS method allowlist for physical group-link and enrollment-override
deletion; CORS tests cover the preflight.

## Data model and constraints

All identifiers are UUIDs, timestamps are `TIMESTAMPTZ`, application columns are
camelCase and physical columns are snake_case. Every historical foreign key uses
`ON DELETE RESTRICT`; no cascade deletes historical data.

### subjects

- `id`, `name` (required), `code` (optional), `description` (optional),
  `created_at`, `updated_at`.
- Codes normalize with trim, NFC, uppercase; blank becomes `NULL`.
- Unique `code` when non-null.

### courses

- `id`, `subject_id -> subjects.id RESTRICT`,
  `owner_id -> users.id RESTRICT`, `created_by_user_id -> users.id RESTRICT`,
  `title` (required), `description` (optional), `cover_id` (optional Hikma cover id),
  `color` (optional Hikma color scheme id), `status` (`DRAFT`/`ACTIVE`/`ARCHIVED`),
  `archived_at` (nullable), `created_at`, `updated_at`.
- `(status = 'ARCHIVED') = (archived_at IS NOT NULL)`.
- Creation requires active `TEACHER`; `owner_id = created_by_user_id = caller`.
- `owner_id` and `created_by_user_id` are immutable in Stage 4. Co-teacher junction
  tables are deferred.
- Status transitions: `DRAFT -> ACTIVE`, `DRAFT -> ARCHIVED`, `ACTIVE -> ARCHIVED`,
  `ARCHIVED -> DRAFT`. Archive is refused while any `DRAFT` or `ACTIVE` offering exists.
- Authoring fields remain editable in any non-`ARCHIVED` status regardless of calendar
  closure. `ARCHIVED` is read-only until restored to `DRAFT`.
- `subject_id` may change only while the course has no offerings; after the first offering it is immutable (`409 COURSE_SUBJECT_LOCKED`).

### course_offerings

- `id`, `course_id -> courses.id RESTRICT`,
  `academic_term_id -> academic_terms.id RESTRICT`,
  optional stream `title`, optional stream `code`, optional `academic_hours` integer
  checked `1..5000`, optional `credits numeric(5,2)` checked `0.01..100`,
  optional `assessment_types` array of enum values, `status`
  (`DRAFT`/`ACTIVE`/`COMPLETED`/`ARCHIVED`), `archived_at`, `created_at`, `updated_at`.
- `assessmentTypes` enum values: `EXAM`, `CREDIT`, `GRADED_CREDIT`, `COURSE_WORK`,
  `COURSE_PROJECT`, `OTHER`; no duplicates; omitted/empty is allowed.
- Stream codes use the same normalization as subject codes; unique
  `(course_id, academic_term_id, code)` when non-null.
- Status transitions: `DRAFT -> ACTIVE`, `DRAFT -> ARCHIVED`, `ACTIVE -> COMPLETED`,
  `COMPLETED -> ACTIVE`, `COMPLETED -> ARCHIVED`; `ARCHIVED` is terminal.
- Activation/reactivation requires open term/year (year not `CLOSED`, term not closed)
  and an `ACTIVE` course. First activation also requires active course and open period.
- Closed periods block all offering mutations; archived offerings are readable history.

### course_offering_groups

- `id`, `course_offering_id -> course_offerings.id RESTRICT`,
  `group_academic_year_id -> group_academic_years.id RESTRICT`,
  `assigned_at`, `assigned_by_user_id`, nullable `ended_at`, `ended_by_user_id`,
  optional end reason, `created_at`, `updated_at`.
- Active link has `ended_at IS NULL`; check both end fields are null together and
  `ended_at > assigned_at`.
- Partial unique index on active `(course_offering_id, group_academic_year_id)` and
  GiST exclusion of overlapping `[assigned_at, ended_at)` intervals for that pair using
  existing `btree_gist`.
- Offering's term year must equal group year's `academic_year_id`; group year must be
  active when assigning.
- TEACHER may assign only owned groups (`group.owner_teacher_id = caller.id`); ADMIN may
  assign any group. Work is checked by the centralized access policy.
- Physical delete only while period is open and the link has no enrollment/academic
  history. Otherwise only ending with date and actor. Ending a link does not by itself
  rewrite enrollments; diff/sync handles them.

### course_enrollments

- Unique `(course_offering_id, student_id)`.
- Fields: `id`, `course_offering_id -> course_offerings.id RESTRICT`,
  `student_id -> users.id RESTRICT`, `status`
  (`ACTIVE`/`COMPLETED`/`TRANSFERRED`/`WITHDRAWN`), `status_changed_at`,
  `created_at`, `updated_at`.
- Student must have active `STUDENT` and `StudentProfile`; blocked students remain
  historical and cannot authenticate.
- Immutable append-only `course_enrollment_status_events`: enrollment id, nullable
  from-status, to-status, occurred_at, actor user id, reason, source
  (`GROUP_ASSIGNMENT`, `ENROLLMENT_SYNC`, `MANUAL`, future extension), optional group
  link/year provenance.
- Immutable append-only `course_enrollment_manual_decisions`: enrollment/offering+student
  reference, decision `INCLUDE`/`EXCLUDE`/`CLEAR`, actor, reason, timestamp. Latest
  non-cleared decision is the standing override.
- Allowed transitions: `ACTIVE -> COMPLETED | TRANSFERRED | WITHDRAWN` and any ended
  status -> `ACTIVE` (repeat enrollment) in an open period. Direct transitions between
  ended statuses are not allowed. `COMPLETED` means completion regardless of academic
  grade. `TRANSFERRED` status currently records an explicit manual transition; a dedicated
  inter-offering transfer workflow is not part of Stage 4.
- Every status change records date, actor, reason and source. Closed periods reject all
  changes. Physical deletion is forbidden.

## Enrollment grounds, diff and sync

For an offering, compute active grounds on request (no background jobs):

1. Active `CourseOfferingGroup` links (`ended_at IS NULL`) whose
   `GroupAcademicYear` matches the offering's year and has an active open
   `StudentGroupMembership` for the student.
2. A standing manual `INCLUDE` decision.
3. A standing manual `EXCLUDE` suppresses group grounds; manual decisions are not
   undone by a later sync.

Desired state is `ACTIVE` iff no `EXCLUDE` and at least one group/`INCLUDE` ground exists.
A student active in several assigned groups is one enrollment and remains active while
any ground exists. Group assignment transactionally auto-enrolls all current active
members, deduplicating against existing rows and respecting `EXCLUDE`; later membership
or group-link changes do not modify enrollments automatically.

`GET .../enrollment-diff` is read-only and returns per student: current status, all
active grounds/group years, manual override, and proposed `ADD`/`REMOVE`/`NONE` action.
`POST .../enrollment-sync` accepts explicitly selected diff items and confirmation,
revalidates under locks in one transaction, and either applies all or returns a 409 with
conflicts (no partial apply). Sync removal uses `WITHDRAWN`; manual completion/withdrawal/
transfer remains protected by its override until the teacher clears it. Sync is forbidden
when the period is closed. Rollover never calls diff or sync.

## Permissions and API outline

Centralize course access in a policy service reusable by controllers/services. Subject
writes are ADMIN-only; `GET /subjects` is readable by ADMIN/TEACHER. A caller with only
ADMIN cannot create a course (no TEACHER role/owner); ADMIN can manage all existing
courses and course group assignments. Existing `/teacher/groups` ownership endpoints
remain unchanged unless separately extended.

Implemented route groups:

- ADMIN: `/admin/subjects` create/list/detail/edit; `GET /subjects` and
  `/subjects/:subjectId` shared read for ADMIN/TEACHER.
- ADMIN/TEACHER: `/courses` list (TEACHER scoped to owner, ADMIN all), `POST /courses`
  (active TEACHER required), `/courses/:courseId`, `PATCH /courses/:courseId`, and
  `/activate`, `/archive`, `/restore`.
- `/courses/:courseId/offerings` and
  `/courses/:courseId/offerings/:offeringId` create/read/edit plus
  `/activate`, `/complete`, `/archive`, `/reopen`.
- Nested `/courses/:courseId/offerings/:offeringId/groups` list/assign,
  `PATCH .../groups/:linkId/end`, `DELETE .../groups/:linkId`.
- Nested `/courses/:courseId/offerings/:offeringId/enrollments` list, manual create,
  `PATCH .../enrollments/:enrollmentId/status`,
  `DELETE .../enrollments/:enrollmentId/override`, `GET .../enrollment-diff`,
  `POST .../enrollment-sync`.
- STUDENT: `GET /student/courses` own current/historical offerings with subject/term/
  status projection.

## Transactions and locking

Use one transaction per operation and a deterministic lock order: course -> offering ->
groups in UUID order -> group years in UUID order -> academic term/year -> enrollments
and users. All status closure checks, group-year equality, active membership reads,
manual override checks and uniqueness rechecks happen under locks. Mass sync and group
assignment are all-or-nothing on conflict. Follow the existing membership/rollover lock
conventions to avoid deadlocks and calendar-write races.

## Verification and documentation requirements

- Unit tests for normalization, status transitions, closure guards, enrollment ground
  union, manual override protection, diff/conflict logic and permissions.
- E2E tests for RBAC (ADMIN-only vs ADMIN+TEACHER vs TEACHER ownership), term close/reopen
  audit and blockers, year-close term freeze, subject/offering unique codes, validations
  (hours/credits/assessmentTypes), group-year mismatch, duplicate/parallel group
  enrollment, rollback on sync conflict, closed-period mutations, history immutability and
  rollover non-interference.
- Update `docs/API.md`, `docs/modules/academic.md`, `docs/modules/groups.md`,
  `docs/DATABASE.md`, `docs/ARCHITECTURE.md`, `docs/CURRENT_STATE.md`, Swagger and
  `docs/api/openapi.json` with `npm run openapi:export` and `openapi:check`.
- Run build, lint, unit and local `_test` e2e checks as documented in `backend/README.md`.

## Workspace read models

F7.1 keeps subject, course and offering IDs stable. Their UI names are «Дисциплина»,
«Курс» and «Поток». Course lists load owner names with the scoped course query and
aggregate active enrollments for ACTIVE offerings in one additional query limited to
that page's course IDs. Counts are per offering. An ACTIVE offering may start later.

Student list ordering and the optional `period` filter use database CURRENT_DATE
before pagination. Non-active enrollments, completed or archived offerings, closed
terms or years and past terms go to archive first. Remaining drafts and future terms
are upcoming. The remainder is current, including both boundary dates. The period is
a display classification and never modifies enrollment status.

## Local demo data

Demo group names omit study year. The annual group state supplies the study year
for each term. Existing development records keep their names until the next demo seed.

For local development, `npm run seed:demo` (documented in [backend README](../../backend/README.md#demo-data-for-local-development)) creates an idempotent synthetic dataset in `lms_dev`. Credentials, generated IDs and the full summary live in the ignored local file `backend/seed-demo.local.md`; do not commit that file.

The seed covers demo ADMIN/TEACHER/STUDENT accounts, closed/active/planned academic years, group states with membership history, subject/course/offering statuses, auto-enrolled groups and enrollment history. Useful Stage 4 manual scenarios:

- `ALG-26-1` has a pending `ADD` in `enrollment-diff` for `student.demo4@lms.test` (active group membership without an enrollment yet).
- `student.demo3@lms.test` has a manual `EXCLUDE`/`WITHDRAWN` state in `ALG-26-1` and a manual `INCLUDE` enrollment in `DB-26-1`.
- Closed `2025/2026` contains `COMPLETED` historical offerings and enrollments.
- Archived course/offering and draft course/offerings cover the remaining lifecycle states.

## Residual risks

1. **ADMIN scope outside coursework.** ADMIN manages all existing courses and course
   group assignments, but existing `/teacher/groups` CRUD remains TEACHER-owner-only.
2. **Active enrollments at term close.** A `COMPLETED` offering may still have `ACTIVE`
   enrollments when the term closes; they remain frozen historical state unless manually
   completed/withdrawn before close.
3. **`TRANSFERRED` workflow.** Status and audit exist as manual transitions; no dedicated
   inter-offering transfer operation or destination link is implemented yet.
4. **Blocking-offering list size.** Term/year close returns all blocking offerings in one
   response without pagination; introduce a bounded DTO if large terms are expected.
5. **Group-link deletion history detection.** History is attributed through status-event
   provenance (`courseOfferingGroupId`). A link that only matched students already
   enrolled through another group can be physically deleted and has no event row.
6. **Repeated enrollment vs future grades.** The unique `(offeringId, studentId)` row is
   one aggregate with append-only status history; per-cycle grades would need an
   immutable enrollment-cycle reference later.
7. **Assessment-type duplicates.** Allowed values come from PostgreSQL enum; duplicate
   rejection is enforced by DTO/backend validation rather than a database constraint.
