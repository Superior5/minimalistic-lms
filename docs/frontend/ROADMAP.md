# Frontend roadmap

F0 Project Foundation provides the runnable scaffold and checks. F0.1 AI Development Environment adds local agent workflows. F1 adds [Design Foundations](design-system/README.md), local Storybook and early accessibility checks. F1.1 provides [15 Hikma UI families](design-system/components.md) and keyboard, layout and accessibility tests. See [current state](CURRENT_STATE.md) for verification limits.

F1.2 Design System Verification is implemented in [Storybook](design-system/README.md#f12-screen-review). Retain the visual direction. The experimental compositions do not define F3 workspaces or later product flows. Baselines require separate approval. Continue using Hikma UI without PrimeVue.

M0 documents [agent handoff](AI_ONBOARDING.md). It adds no application features.

## Planned

- Application — F2 [API Integration & Auth](ARCHITECTURE.md#f2-integration-requirements) (openapi-typescript, openapi-fetch, MSW and [contract checks](TESTING.md#planned-f2-contract-checks)), F2.1 Authentication UI, F3 Application Shell, F3.1 Navigation & Workspaces.
- Academic management — F4 Teachers Management, F5 Academic Structure, F6 Students Management, F6.1 Groups Management, F6.2 Memberships.
- Learning — F7 Subjects & Courses, F8 Learning Content, F8.1 Reading Experience, F9 Assignments, F10 Submissions, F11 Reviews & Grades, F12 Gradebook & Progress.
- Completion — F13 Dashboard & Search, F14 Personalization, F15 Production Readiness.

Add TanStack Form, Zod, TanStack Table, VueUse and Day.js only for concrete use cases.
