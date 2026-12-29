# ADR-016: Frontend subjects and courses workspace scope

Status: Accepted

## Context

Backend Stage 4 ([ADR-013](ADR-013-subjects-courses-and-offerings.md)) exposes a global
subject catalog, teacher-owned reusable courses, term-bound offerings, group assignments,
enrollment workflows and a read-only student course projection. The existing client
already separates list parameters into routes, keeps remote state in Vue Query and composes
domain modules through pages. F7 needs explicit navigation, deep-link and role boundaries
without inventing endpoints or duplicating backend rules.

## Decision

- Create one `frontend/src/modules/courses/` module for subjects, courses, offerings,
  group links, enrollments, enrollment sync and the student course projection. Pages
  compose it through its public `index.ts`; the module does not import sibling domain
  modules.
- Route layout:
  - `/space/admin/subjects` — ADMIN subject catalog;
  - `/space/admin/courses` — ADMIN view of all courses;
  - `/space/teacher/courses` — TEACHER view of owned courses;
  - `/space/student/courses` — read-only student courses, replacing the former
    `learning` placeholder.
- Subject lists keep `page` and `search` in route query. Courses use a route-backed
  master-detail workspace with `page`, `search`, `status`, `subjectId` and selected
  `course` in query. Selecting a course opens its detail workspace with offerings; the
  course list is hidden while a course is selected, and closing the detail returns to
  the list with its filters intact.
- The selected course keeps offering-list filters in query: `offeringPage`,
  `offeringStatus`, `offeringTermId`, and selected `offering`. Inside an offering the
  route-backed `panel` switch selects `enrollments` (default), `groups` or `sync`.
  Enrollment lists add `enrollmentSearch`, `enrollmentStatus` and `enrollmentPage`.
  Selecting a course clears offering/enrollment context; changing filters resets the
  corresponding page.
- Admin-only accounts do not have the `TEACHER` role required to create a course. The
  interface shows existing courses, keeps management actions available and explains why
  creation is unavailable. Teacher-owned creation remains available to `TEACHER` and
  `ADMIN + TEACHER` accounts.
- Group assignment uses the Teacher-owned group and annual-state endpoints to find
  active groups in the offering term's academic year. Existing assigned active links are
  excluded from the picker. Ending a link accepts an optional reason; deleting a link is
  confirmed and surfaces history conflicts from the server. There is no global ADMIN group
  directory in the current contract, so ADMIN-only accounts can inspect, end and delete
  links but cannot create an assignment from an arbitrary group; this remains a backend
  contract request rather than an invented endpoint.
- Manual enrollment searches active students through the ADMIN student endpoint in the
  admin workspace and the scoped TEACHER student endpoint in the teacher workspace. The
  standing manual decision and status changes are explicit; clearing a manual decision
  requires a reason. Enrollment history read endpoints do not exist in the current
  contract, so the UI shows current status, status timestamp and standing override only.
- Enrollment sync loads the read-only `enrollment-diff`, owns selection locally, displays
  each student's grounds, manual decision and reason, and applies only explicitly
  confirmed selected items with `confirm: true`. Selection is keyed by student and
  proposed action, is pruned when a refreshed preview changes, and is cleared after a
  successful sync or offering context change. An `ENROLLMENT_SYNC_CONFLICT` closes the
  confirmation, shows structured conflict details, refreshes the preview and requires a
  new confirmation.
- The student section uses `GET /student/courses` with `page` and `status` in route
  query, shows read-only cards and hides single-page pagination.
- `coverId` and `color` are opaque backend strings. The frontend keeps a local catalog
  that maps the Stage 4 demo identifiers to the three existing bundled artwork plates and
  existing palette tokens, with a deterministic fallback. The course form presents the
  three plates as visual cover presets and colors as swatches; legacy Stage 4 cover IDs map
  to the matching preset. It adds no new artwork assets; a later collection can extend the
  mapping without changing API contracts.
- All course-module queries use the `['courses']` Vue Query prefix. Mutations invalidate
  that prefix, including subject lookup options, offering detail/diff and student course
  queries. Domain errors map stable backend codes without matching prose.

## Consequences

F7 is implemented within one module and one route/query contract. Selected course,
offering, panel and list filters remain deep-linkable and survive reload, while local
selection and dialog drafts stay transient. Existing Hikma UI families, loading regions
and skeletons are reused without new shared primitives. Admin-only group assignment and
enrollment status-history views remain explicitly limited by the current backend
contract.
