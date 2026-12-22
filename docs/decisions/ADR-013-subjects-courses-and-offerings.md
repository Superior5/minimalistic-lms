# ADR-013: Subjects, reusable courses, offerings and enrollment

Status: Accepted

## Context

Stage 4 introduces the teaching catalog and the first records that depend on both the
shared calendar and teacher-owned groups. It refines the future course reference in
[ADR-002](ADR-002-academic-year-and-term-model.md), the annual group state rule in
[ADR-004](ADR-004-group-academic-history.md) and the course access/history follow-up in
[ADR-007](ADR-007-membership-access-and-history.md); their existing calendar, group and
membership decisions remain in force. A course may be reused across academic years,
may run several times in one term, and may be published section by section in later
terms. Assigning a group must not rewrite completed student history, and enrollment
changes must remain explicit and auditable.

## Decision

Separate the reusable authoring entity from its delivery:

- `Subject` is the global discipline catalog managed by ADMIN.
- `Course` is a teacher-owned reusable course. It has no direct term reference and has
  statuses `DRAFT`, `ACTIVE`, `ARCHIVED`.
- `CourseOffering` is one delivery of a course in an `AcademicTerm`. Multiple offerings
  of one course, including several in one term, are allowed. It has statuses `DRAFT`,
  `ACTIVE`, `COMPLETED`, `ARCHIVED`.
- `CourseOfferingGroup` links an offering to a `GroupAcademicYear` with assignment and
  ending dates and actors.
- `CourseEnrollment` is unique per `(courseOfferingId, studentId)` and has statuses
  `ACTIVE`, `COMPLETED`, `TRANSFERRED`, `WITHDRAWN`. Immutable status-history rows record
  every transition and repeated enrollment with timestamp, actor, reason and source.

ADMIN manages the subject catalog. Course creation requires the active `TEACHER` role;
an ADMIN may also hold that role. An ADMIN can manage every course, offering, group
assignment and enrollment after creation, while a TEACHER manages only owned courses and
may assign only owned groups. The ownership and admin-override checks live in one access
policy service so later co-teacher relations can extend it.

Groups are assigned through `GroupAcademicYear`. The group year must equal the academic
year of the offering's term. Assigning a group creates enrollments for current active
members in one transaction. It never creates duplicate enrollments when a student is
active in several assigned groups. Later group or membership changes do not mutate
enrollments automatically: an on-demand `enrollment-diff` reports additions and removals
from all active grounds, and `enrollment-sync` applies explicitly selected changes
transactionally in open periods. Standing manual decisions override automatic grounds
until explicitly cleared, so synchronization cannot undo an individual decision.

Explicit `closedAt`/`closedById` and append-only audit events are added to
`AcademicTerm`. ADMIN closes or reopens a term only while its `AcademicYear` is open,
with a mandatory reason for reopening. Calendar dates never close a term. A closed year
blocks every child term. Closing a term is refused while it has `DRAFT` or `ACTIVE`
offerings, returning the blocking offerings. Closed terms block offering, group-link,
enrollment and future academic-data mutations. Authoring a `Course` remains allowed.

Course status transitions are `DRAFT -> ACTIVE`, `DRAFT -> ARCHIVED`, `ACTIVE -> ARCHIVED`
and `ARCHIVED -> DRAFT`. Archiving is refused with `DRAFT` or `ACTIVE` offerings.
Offering transitions are `DRAFT -> ACTIVE`, `DRAFT -> ARCHIVED`, `ACTIVE -> COMPLETED`,
`COMPLETED -> ACTIVE` and `COMPLETED -> ARCHIVED`; `ARCHIVED` is terminal. Reactivation
requires an open period and an `ACTIVE` course.

Rollover remains unchanged: it moves memberships only. Courses, offerings, group links
and enrollments are neither created nor copied automatically. An explicit bulk
reassignment operation is deferred.

`CourseTeacher` and `CourseOfferingTeacher` are not implemented in Stage 4. The single
owner plus centralized access policy leaves room to add these junction entities later.
See [the Stage 4 specification](../modules/subjects-courses.md) and
[ADR-014](ADR-014-versioned-course-materials.md).

## Consequences

Historical offerings and published material can stay readable after terms close because
delivery records reference immutable identities and append-only history. Offerings cannot
be deleted physically and enrollment history cannot use cascading deletes. All closure
and transition checks must lock the course/offering/group/calendar records in the
established order. The existing group module keeps its own teacher-only ownership rules;
ADMIN management in this ADR applies to course assignment and course delivery.

## Rejected alternatives

Binding `Course` directly to a term would duplicate authoring content for every delivery
and prevent reuse. Deriving enrollment only from live group membership would erase past
course rosters. Automatically synchronizing memberships into enrollments would overwrite
manual teacher decisions. Deleting archived offerings or enrollment rows would destroy
the history required by later gradebooks.
