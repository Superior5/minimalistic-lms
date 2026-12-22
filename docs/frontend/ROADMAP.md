# Frontend roadmap

F0 Project Foundation provides the runnable scaffold and checks. F0.1 AI Development Environment adds local agent workflows. F1 adds [Design Foundations](design-system/README.md), local Storybook and early accessibility checks. F1.1 provides 15 Hikma UI families and keyboard, layout and accessibility tests; F2.1 adds [HkNote](design-system/components.md) and the public-page brand backdrop. See [current state](CURRENT_STATE.md) for verification limits.

F1.2 Design System Verification is implemented in [Storybook](design-system/README.md#f12-screen-review). Retain the visual direction. The experimental compositions do not define F3 workspaces or later product flows. Baselines require separate approval. Continue using Hikma UI without PrimeVue.

M0 documents [agent handoff](AI_ONBOARDING.md). It adds no application features.

F2 API Integration & Auth is implemented: generated [OpenAPI types](../../frontend/src/shared/api/openapi.d.ts), typed HTTP client, Pinia session ownership, local logout and forced password change rules, MSW and [contract checks](TESTING.md#f2-contract-and-auth-checks). F2.1 adds the login and password-change screens. F3 adds the protected `/space` shell, role-aware planned sections, shared persistent appearance settings and guarded redirects. F3.1 adds role workspaces (`admin`, `teacher`, `student`), `/space/<workspace>` routes, workspace switching and last-workspace persistence. F4 adds Teachers Management with the shared authenticated API client, route-backed list filters, dialogs and one-time password handling. F5 adds the Academic Structure calendar for ADMIN and read-only TEACHER workspaces, including Stage 4 year and term closure, reopening and blocking-offering feedback as recorded in [ADR-015](../decisions/ADR-015-frontend-academic-calendar-scope.md), and the reusable `HkDatePicker` family. The public `/` home stays available for future optional games and puzzles.

## Planned

- Academic management — F6 Students Management, F6.1 Groups Management, F6.2 Memberships.
- Learning — F7 Subjects & Courses, F8 Learning Content, F8.1 Reading Experience, F9 Assignments, F10 Submissions, F11 Reviews & Grades, F12 Gradebook & Progress.
- Completion — F13 Dashboard & Search, F14 Personalization, F15 Production Readiness.

Add TanStack Form, Zod, TanStack Table, VueUse and Day.js only for concrete use cases.
