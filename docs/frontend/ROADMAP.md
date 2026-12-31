# Frontend roadmap

F0 Project Foundation provides the runnable scaffold and checks. F0.1 AI Development Environment adds local agent workflows. F1 adds [Design Foundations](design-system/README.md), local Storybook and early accessibility checks. F1.1 provides 15 Hikma UI families and keyboard, layout and accessibility tests; F2.1 adds [HkNote](design-system/components.md) and the public-page brand backdrop. See [current state](CURRENT_STATE.md) for verification limits.

F1.2 Design System Verification is implemented in [Storybook](design-system/README.md#f12-screen-review). Retain the visual direction. The experimental compositions do not define F3 workspaces or later product flows. Baselines require separate approval. Continue using Hikma UI without PrimeVue.

M0 documents [agent handoff](AI_ONBOARDING.md). It adds no application features.

F2 API Integration & Auth is implemented: generated [OpenAPI types](../../frontend/src/shared/api/openapi.d.ts), typed HTTP client, Pinia session ownership, local logout and forced password change rules, MSW and [contract checks](TESTING.md#f2-contract-and-auth-checks). F2.1 adds the login and password-change screens. F3 adds the protected `/space` shell, role-aware planned sections, shared persistent appearance settings and guarded redirects. F3.1 adds role workspaces (`admin`, `teacher`, `student`), `/space/<workspace>` routes, workspace switching and last-workspace persistence. F4 adds Teachers Management with the shared authenticated API client, route-backed list filters, dialogs and one-time password handling. F5 adds the Academic Structure calendar for ADMIN and read-only TEACHER workspaces, including Stage 4 year and term closure, reopening and blocking-offering feedback as recorded in [ADR-015](../decisions/ADR-015-frontend-academic-calendar-scope.md), and the reusable `HkDatePicker` family. F6 adds Students Management at `/space/admin/students` and `/space/teacher/students` with route-backed directory filters, admin profile/edit/block/reset dialogs with one-time passwords, and a read-only teacher details dialog with scoped membership history. F6.1 adds Groups Management at `/space/teacher/groups` with directory filters, group create/edit/archive dialogs and annual-state add/edit/archive flows. F6.2 adds Memberships at `/space/teacher/memberships` with context selection, roster filters, explicit new/existing enrollment, details, close, transfer, restore and a route-backed rollover panel with preview, selection and conflict refresh. Academic management F6–F6.2 is complete. F7 Subjects & Courses is implemented: subjects catalog, course directory/lifecycle, offerings and lifecycle, offering group assignments, manual enrollments/statuses/overrides, enrollment diff/sync with conflict refresh and the read-only student course view. F8 Learning Content is in progress. The public `/` home stays available for future optional games and puzzles.

F7.1 is implemented. It adds plain-language labels, open offering shortcuts and counts,
setup guidance, compact offering navigation, roster change previews, owner names in
administration and period filters for students.

## F8 Learning Content

See the [delivery order and editor design](F8.md). A–E integrate the Stage 5 types,
authoring, initial publication, reading and file libraries. F continues with release
selection, schedules, history and restoration.

## Planned

- Learning — F8 Learning Content, F8.1 Reading Experience, F9 Assignments, F10 Submissions, F11 Reviews & Grades, F12 Gradebook & Progress.
- Completion — F13 Dashboard & Search, F14 Personalization, F15 Production Readiness.
- Unscheduled — Interactive programming for demonstrations and assignments with
  backend execution in two or three languages. [F8 code examples](../modules/learning-content.md#code-presentation-in-f8)
  are display-only.

Add TanStack Form, Zod, TanStack Table, VueUse and Day.js only for concrete use cases.
